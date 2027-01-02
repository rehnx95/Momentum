import { useCallback, useEffect, useState } from "react";

const DEFAULT_VIEW_STATE = {
  companyFilter: "all",
  durationFilter: "all",
  sortOrder: "frequency-desc",
  activeFilter: "all",
  hideSkipped: false,
  search: "",
  pageSize: 50,
  currentPage: 1,
  randomProblemId: null,
};
const ACTIVE_FILTERS = new Set(["all", "done", "skipped", "todo", "starred"]);
const SORT_ORDERS = new Set(["frequency-asc", "frequency-desc"]);
const PAGE_SIZES = new Set([25, 50, 100]);
const warnedStorageKeys = new Set();

function viewStateKey(userId) {
  return `momentum:practice-view:${userId || "guest"}`;
}

function scrollStateKey(userId) {
  return `momentum:practice-scroll:${userId || "guest"}`;
}

function warnStorageFailure(key, operation, error) {
  if (warnedStorageKeys.has(key)) return;
  warnedStorageKeys.add(key);
  console.warn(`Could not ${operation} Practice view state "${key}":`, error);
}

function normalizeViewState(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Stored Practice view state must be an object.");
  }

  return {
    companyFilter: typeof value.companyFilter === "string" ? value.companyFilter : "all",
    durationFilter: typeof value.durationFilter === "string" ? value.durationFilter : "all",
    sortOrder: SORT_ORDERS.has(value.sortOrder) ? value.sortOrder : DEFAULT_VIEW_STATE.sortOrder,
    activeFilter: ACTIVE_FILTERS.has(value.activeFilter)
      ? value.activeFilter
      : DEFAULT_VIEW_STATE.activeFilter,
    hideSkipped: typeof value.hideSkipped === "boolean" ? value.hideSkipped : false,
    search: typeof value.search === "string" ? value.search : "",
    pageSize: PAGE_SIZES.has(value.pageSize) ? value.pageSize : DEFAULT_VIEW_STATE.pageSize,
    currentPage:
      Number.isSafeInteger(value.currentPage) && value.currentPage > 0 ? value.currentPage : 1,
    randomProblemId:
      typeof value.randomProblemId === "string" && value.randomProblemId
        ? value.randomProblemId
        : null,
  };
}

function readViewState(key) {
  try {
    const stored = localStorage.getItem(key);
    return stored ? normalizeViewState(JSON.parse(stored)) : { ...DEFAULT_VIEW_STATE };
  } catch (error) {
    warnStorageFailure(key, "read", error);
    return { ...DEFAULT_VIEW_STATE };
  }
}

function writeViewState(key, state) {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch (error) {
    warnStorageFailure(key, "save", error);
  }
}

export function readPracticeScrollPosition(userId) {
  const key = scrollStateKey(userId);
  try {
    const stored = localStorage.getItem(key);
    if (stored === null) return 0;
    const scrollY = Number(stored);
    return Number.isFinite(scrollY) && scrollY >= 0 ? scrollY : 0;
  } catch (error) {
    warnStorageFailure(key, "read", error);
    return 0;
  }
}

export function savePracticeScrollPosition(userId, scrollY) {
  const key = scrollStateKey(userId);
  try {
    localStorage.setItem(key, String(Math.max(0, Math.floor(scrollY))));
  } catch (error) {
    warnStorageFailure(key, "save", error);
  }
}

export default function usePracticeViewState(userId) {
  const key = viewStateKey(userId);
  const [snapshot, setSnapshot] = useState(() => ({
    key,
    state: readViewState(key),
  }));
  const ready = snapshot.key === key;
  const state = ready ? snapshot.state : DEFAULT_VIEW_STATE;

  useEffect(() => {
    if (!ready) setSnapshot({ key, state: readViewState(key) });
  }, [key, ready]);

  useEffect(() => {
    if (ready) writeViewState(key, state);
  }, [key, ready, state]);

  const update = useCallback(
    (updates, { resetPage = true } = {}) => {
      setSnapshot((current) => {
        const base = current.key === key ? current.state : readViewState(key);
        const resolvedUpdates = Object.fromEntries(
          Object.entries(updates).map(([field, value]) => [
            field,
            typeof value === "function" ? value(base[field]) : value,
          ]),
        );
        return {
          key,
          state: {
            ...base,
            ...resolvedUpdates,
            ...(resetPage ? { currentPage: 1 } : {}),
          },
        };
      });
    },
    [key],
  );

  return {
    key,
    ready,
    state,
    update,
  };
}
