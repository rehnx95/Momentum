import { useCallback, useEffect, useState } from "react";
import {
  getCachedCompanyProblemDatabase,
  loadCompanyProblemDatabase,
} from "../data/companyProblemDatabase";
import { supabase } from "../../../shared/lib/supabase";

const GUEST_PROBLEMS_KEY = "momentum:guest:company-problems";
const CUSTOM_COLUMNS = "id, title, leetcode_url, difficulty, company, duration, progress_id";
const CUSTOM_CACHE_TTL = 60_000;
const customProblemsCache = new Map();
const customProblemsRequests = new Map();

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readGuestProblems() {
  const stored = JSON.parse(localStorage.getItem(GUEST_PROBLEMS_KEY) || "[]");
  if (!Array.isArray(stored) || !stored.every(isRecord)) {
    throw new Error("Saved practice problems have an invalid format.");
  }
  return stored;
}

function createId() {
  return (
    globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

function normalizeCustomProblem(problem, companies, idPrefix) {
  const company = companies.find((item) => item.id === problem.company);
  if (!company) {
    throw new Error(`Company "${problem.company}" is not in the company list.`);
  }
  return {
    id: `${idPrefix}${problem.id}`,
    progress_id: problem.progress_id,
    title: problem.title,
    leetcode_url: problem.leetcode_url,
    practice_url: null,
    article_url: null,
    youtube_url: null,
    difficulty: problem.difficulty,
    is_custom: true,
    companies: {
      [company.id]: {
        [problem.duration]: {
          frequency: Number(problem.frequency || 0),
        },
      },
    },
  };
}

function getCustomCacheKey(userId) {
  return userId || "guest";
}

function getCachedCustomProblems(userId) {
  return customProblemsCache.get(getCustomCacheKey(userId)) || null;
}

function hasFreshCustomProblems(userId, cachedCustom = getCachedCustomProblems(userId)) {
  return Boolean(userId && cachedCustom && Date.now() - cachedCustom.cachedAt < CUSTOM_CACHE_TTL);
}

function cacheCustomProblems(userId, problems) {
  customProblemsCache.set(getCustomCacheKey(userId), {
    problems,
    cachedAt: Date.now(),
  });
}

function loadCustomProblemRows(userId) {
  const key = getCustomCacheKey(userId);
  const pending = customProblemsRequests.get(key);
  if (pending) return pending;

  const request = (async () => {
    if (!supabase) throw new Error("The database connection is unavailable.");
    const { data, error } = await supabase
      .from("user_company_problems")
      .select(CUSTOM_COLUMNS)
      .eq("user_id", userId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data || [];
  })().finally(() => customProblemsRequests.delete(key));
  customProblemsRequests.set(key, request);
  return request;
}

export default function useCompanyProblemCollection(userId) {
  const [collection, setCollection] = useState(getCachedCompanyProblemDatabase);
  const [customProblems, setCustomProblems] = useState(
    () => getCachedCustomProblems(userId)?.problems || [],
  );
  const [loading, setLoading] = useState(() => {
    const cachedCustom = getCachedCustomProblems(userId);
    return !(getCachedCompanyProblemDatabase() && hasFreshCustomProblems(userId, cachedCustom));
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const cachedDatabase = getCachedCompanyProblemDatabase();
    const cachedCustom = getCachedCustomProblems(userId);
    const hasCachedCollection = Boolean(cachedDatabase && cachedCustom);
    const cachedCustomIsFresh = hasFreshCustomProblems(userId, cachedCustom);
    if (cachedDatabase) setCollection(cachedDatabase);
    else setCollection(null);
    if (cachedCustom) setCustomProblems(cachedCustom.problems);
    else setCustomProblems([]);
    setLoading(!hasCachedCollection || !cachedCustomIsFresh);
    setError("");

    if (hasCachedCollection && cachedCustomIsFresh) {
      return () => {
        active = false;
      };
    }

    const loadCollection = async () => {
      try {
        const customRowsPromise = userId
          ? loadCustomProblemRows(userId)
          : Promise.resolve(readGuestProblems());
        const [database, customRows] = await Promise.all([
          loadCompanyProblemDatabase(),
          customRowsPromise,
        ]);
        const loadedCustomProblems = customRows.map((problem) =>
          normalizeCustomProblem(problem, database.companies, userId ? "custom-" : ""),
        );
        cacheCustomProblems(userId, loadedCustomProblems);
        if (!active) return;
        setCollection(database);
        setCustomProblems(loadedCustomProblems);
      } catch (loadError) {
        if (!active) return;
        console.error("Failed to load practice problems:", loadError);
        setError(
          userId
            ? "Could not load practice problems. Check your connection and apply the latest Supabase migration."
            : "Could not load practice problems. Check your connection and try again.",
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadCollection();
    return () => {
      active = false;
    };
  }, [userId]);

  const addProblem = useCallback(
    async (problem) => {
      if (!collection) return null;
      setSaving(true);
      setError("");
      try {
        if (userId) {
          if (!supabase) throw new Error("The database connection is unavailable.");
          const { data, error: insertError } = await supabase
            .from("user_company_problems")
            .insert({ user_id: userId, ...problem })
            .select(CUSTOM_COLUMNS)
            .single();
          if (insertError) throw insertError;
          const addedProblem = normalizeCustomProblem(data, collection.companies, "custom-");
          const nextProblems = [...customProblems, addedProblem];
          cacheCustomProblems(userId, nextProblems);
          setCustomProblems(nextProblems);
          return addedProblem;
        }

        const guestProblem = {
          id: `guest-${createId()}`,
          ...problem,
        };
        const addedProblem = normalizeCustomProblem(guestProblem, collection.companies, "");
        const nextProblems = [...customProblems, guestProblem];
        localStorage.setItem(GUEST_PROBLEMS_KEY, JSON.stringify(nextProblems));
        const normalizedProblems = [...customProblems, addedProblem];
        cacheCustomProblems(userId, normalizedProblems);
        setCustomProblems(normalizedProblems);
        return addedProblem;
      } catch (saveError) {
        console.error("Failed to save a company problem:", saveError);
        setError(
          userId
            ? "Could not save this problem. Check your connection and try again."
            : "Could not save this problem in this browser. Check available storage and try again.",
        );
        return null;
      } finally {
        setSaving(false);
      }
    },
    [collection, customProblems, userId],
  );

  return { collection, customProblems, loading, saving, error, setError, addProblem };
}
