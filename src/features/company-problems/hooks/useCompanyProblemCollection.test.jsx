// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const supabaseMock = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock("../../../shared/lib/supabase", () => ({ supabase: supabaseMock }));

import useCompanyProblemCollection from "./useCompanyProblemCollection";
import { COMPANY_PROBLEMS_ADMIN_ID } from "../config";

const database = {
  schema_version: 3,
  companies: [{ id: "alpha", name: "Alpha" }],
  durations: [{ id: "all", label: "All" }],
  problems: [],
};

function mockDatabaseFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => database,
    }),
  );
}

function createRowsQuery(rows = []) {
  const query = {
    select: vi.fn(() => query),
    order: vi.fn().mockResolvedValue({ data: rows, error: null }),
  };
  return query;
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("useCompanyProblemCollection", () => {
  it("rejects additions from non-admin users", async () => {
    mockDatabaseFetch();
    supabaseMock.from.mockReturnValue(createRowsQuery());
    const { result } = renderHook(() => useCompanyProblemCollection(null));
    await waitFor(() => expect(result.current.loading).toBe(false));

    let added;
    await act(async () => {
      added = await result.current.addProblem({
        title: "New Problem",
        leetcode_url: "https://leetcode.com/problems/new-problem/",
        difficulty: "Hard",
        company: "alpha",
        duration: "all",
        progress_id: "leetcode-new-problem",
      });
    });

    expect(added).toBeNull();
    expect(result.current.error).toContain("administrator");
    expect(localStorage.getItem("momentum:guest:company-problems")).toBeNull();
  });

  it("stores admin additions in the shared Supabase collection", async () => {
    mockDatabaseFetch();
    const loadedQuery = {
      select: vi.fn(() => loadedQuery),
      eq: vi.fn(() => loadedQuery),
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    const insertedRow = {
      id: "shared-problem",
      title: "New Problem",
      leetcode_url: "https://leetcode.com/problems/new-problem/",
      difficulty: "Hard",
      company: "alpha",
      duration: "all",
      progress_id: "leetcode-new-problem",
    };
    const insertQuery = {
      insert: vi.fn(() => insertQuery),
      select: vi.fn(() => insertQuery),
      single: vi.fn().mockResolvedValue({ data: insertedRow, error: null }),
    };
    const sharedQuery = createRowsQuery();
    let sharedTableCalls = 0;
    supabaseMock.from.mockImplementation((table) => {
      if (table === "user_company_problems") return loadedQuery;
      sharedTableCalls += 1;
      return sharedTableCalls === 1 ? sharedQuery : insertQuery;
    });
    const { result } = renderHook(() => useCompanyProblemCollection(COMPANY_PROBLEMS_ADMIN_ID));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.addProblem({
        title: "New Problem",
        leetcode_url: "https://leetcode.com/problems/new-problem/",
        difficulty: "Hard",
        company: "alpha",
        duration: "all",
        progress_id: "leetcode-new-problem",
      });
    });

    expect(insertQuery.insert).toHaveBeenCalledWith(
      expect.objectContaining({ progress_id: "leetcode-new-problem" }),
    );
    expect(result.current.customProblems[0].id).toBe("shared-shared-problem");
  });

  it("loads shared additions for all users", async () => {
    mockDatabaseFetch();
    const sharedQuery = createRowsQuery([
      {
        id: "public-problem",
        title: "Shared Problem",
        leetcode_url: "https://leetcode.com/problems/shared-problem/",
        difficulty: "Easy",
        company: "alpha",
        duration: "all",
        progress_id: "leetcode-shared-problem",
      },
    ]);
    supabaseMock.from.mockReturnValue(sharedQuery);
    const { result } = renderHook(() => useCompanyProblemCollection(null));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.customProblems).toEqual(
      expect.arrayContaining([expect.objectContaining({ title: "Shared Problem" })]),
    );
  });

  it("shows built-in problems while remote company rows are still loading", async () => {
    mockDatabaseFetch();
    const pendingUserQuery = {
      select: vi.fn(() => pendingUserQuery),
      eq: vi.fn(() => pendingUserQuery),
      order: vi.fn(() => new Promise(() => {})),
    };
    const sharedQuery = createRowsQuery();
    supabaseMock.from.mockImplementation((table) =>
      table === "user_company_problems" ? pendingUserQuery : sharedQuery,
    );
    const { result } = renderHook(() => useCompanyProblemCollection("slow-user"));

    await waitFor(() => expect(result.current.collection).toBe(database));
    expect(result.current.loading).toBe(true);
  });

  it("reuses the cached database and custom problems when Practice remounts", async () => {
    mockDatabaseFetch();
    const loadedQuery = {
      select: vi.fn(() => loadedQuery),
      eq: vi.fn(() => loadedQuery),
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    const sharedQuery = createRowsQuery();
    supabaseMock.from.mockImplementation((table) =>
      table === "user_company_problems" ? loadedQuery : sharedQuery,
    );

    const firstMount = renderHook(() => useCompanyProblemCollection("cache-user"));
    await waitFor(() => expect(firstMount.result.current.loading).toBe(false));
    const fetchCallsAfterFirstMount = fetch.mock.calls.length;
    firstMount.unmount();

    const secondMount = renderHook(() => useCompanyProblemCollection("cache-user"));
    expect(secondMount.result.current.loading).toBe(false);
    expect(secondMount.result.current.collection).toBe(database);
    expect(supabaseMock.from).toHaveBeenCalledWith("user_company_problems");
    expect(supabaseMock.from).toHaveBeenCalledWith("company_problems");
    expect(fetch).toHaveBeenCalledTimes(fetchCallsAfterFirstMount);
  });
});
