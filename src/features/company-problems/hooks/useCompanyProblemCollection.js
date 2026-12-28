import { useCallback, useEffect, useState } from "react";
import {
  getCachedCompanyProblemDatabase,
  loadCompanyProblemDatabase,
} from "../data/companyProblemDatabase";
import { supabase } from "../../../shared/lib/supabase";
import { COMPANY_PROBLEMS_ADMIN_ID } from "../config";

const GUEST_PROBLEMS_KEY = "momentum:guest:company-problems";
const CUSTOM_COLUMNS = "id, title, leetcode_url, difficulty, company, duration, progress_id";
const SHARED_COLUMNS = CUSTOM_COLUMNS;
const CUSTOM_CACHE_TTL = 60_000;
const customProblemsCache = new Map();
const customProblemsRequests = new Map();
let sharedProblemsCache = null;
let sharedProblemsRequest = null;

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

function getCachedSharedProblems() {
  return sharedProblemsCache;
}

function cacheSharedProblems(problems) {
  sharedProblemsCache = { problems, cachedAt: Date.now() };
}

function loadSharedProblemRows() {
  if (!supabase) return Promise.resolve([]);
  if (sharedProblemsRequest) return sharedProblemsRequest;

  sharedProblemsRequest = (async () => {
    const { data, error } = await supabase
      .from("company_problems")
      .select(SHARED_COLUMNS)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data || [];
  })()
    .then((rows) => {
      cacheSharedProblems(rows);
      return rows;
    })
    .finally(() => {
      sharedProblemsRequest = null;
    });
  return sharedProblemsRequest;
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
  const [personalProblems, setPersonalProblems] = useState(
    () => getCachedCustomProblems(userId)?.problems || [],
  );
  const [sharedProblems, setSharedProblems] = useState([]);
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
    if (cachedCustom) setPersonalProblems(cachedCustom.problems);
    else setPersonalProblems([]);
    setSharedProblems([]);
    setLoading(!hasCachedCollection || !cachedCustomIsFresh);
    setError("");

    if (hasCachedCollection && cachedCustomIsFresh) {
      const refreshSharedProblems = async () => {
        try {
          const rows = await loadSharedProblemRows();
          if (active) {
            setSharedProblems(
              rows.map((problem) =>
                normalizeCustomProblem(problem, cachedDatabase.companies, "shared-"),
              ),
            );
          }
        } catch (loadError) {
          if (!active) return;
          console.error("Failed to load shared company problems:", loadError);
          setError("Could not load shared company problems. Check your connection and database migration.");
        } finally {
          if (active) setLoading(false);
        }
      };
      void refreshSharedProblems();
      return () => {
        active = false;
      };
    }

    const loadCollection = async () => {
      try {
        const customRowsPromise = userId
          ? loadCustomProblemRows(userId)
          : Promise.resolve(readGuestProblems());
        const database = await loadCompanyProblemDatabase();
        if (!active) return;
        setCollection(database);

        const [customRows, sharedRows] = await Promise.all([
          customRowsPromise,
          loadSharedProblemRows(),
        ]);
        const loadedCustomProblems = customRows.map((problem) =>
          normalizeCustomProblem(problem, database.companies, userId ? "custom-" : ""),
        );
        const loadedSharedProblems = sharedRows.map((problem) =>
          normalizeCustomProblem(problem, database.companies, "shared-"),
        );
        cacheCustomProblems(userId, loadedCustomProblems);
        if (!active) return;
        setPersonalProblems(loadedCustomProblems);
        setSharedProblems(loadedSharedProblems);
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
      if (userId !== COMPANY_PROBLEMS_ADMIN_ID) {
        setError("Only the company problems administrator can add shared problems.");
        return null;
      }
      setSaving(true);
      setError("");
      try {
        if (!supabase) throw new Error("The database connection is unavailable.");
        const { data, error: insertError } = await supabase
          .from("company_problems")
          .insert({ ...problem })
          .select(SHARED_COLUMNS)
          .single();
        if (insertError) throw insertError;
        const addedProblem = normalizeCustomProblem(data, collection.companies, "shared-");
        cacheSharedProblems([...(getCachedSharedProblems()?.problems || []), data]);
        setSharedProblems([...sharedProblems, addedProblem]);
        return addedProblem;
      } catch (saveError) {
        console.error("Failed to save a company problem:", saveError);
        setError(
          "Could not save this problem for everyone. Check your connection and the shared company-problems database migration.",
        );
        return null;
      } finally {
        setSaving(false);
      }
    },
    [collection, sharedProblems, userId],
  );

  return {
    collection,
    customProblems: [...sharedProblems, ...personalProblems],
    loading,
    saving,
    error,
    setError,
    addProblem,
  };
}
