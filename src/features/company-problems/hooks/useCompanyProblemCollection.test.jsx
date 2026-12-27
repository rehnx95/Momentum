// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const supabaseMock = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock("../../../shared/lib/supabase", () => ({ supabase: supabaseMock }));

import useCompanyProblemCollection from "./useCompanyProblemCollection";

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

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("useCompanyProblemCollection", () => {
  it("saves guest additions in local storage", async () => {
    mockDatabaseFetch();
    const { result } = renderHook(() => useCompanyProblemCollection(null));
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

    expect(result.current.customProblems).toHaveLength(1);
    expect(result.current.customProblems[0]).toMatchObject({
      title: "New Problem",
      companies: { alpha: { all: { frequency: 0 } } },
      progress_id: "leetcode-new-problem",
    });
    expect(JSON.parse(localStorage.getItem("momentum:guest:company-problems"))).toHaveLength(1);
  });

  it("stores signed-in additions in the user's private Supabase collection", async () => {
    mockDatabaseFetch();
    const loadedQuery = {
      select: vi.fn(() => loadedQuery),
      eq: vi.fn(() => loadedQuery),
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    const insertedRow = {
      id: "saved-problem",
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
    supabaseMock.from.mockReturnValueOnce(loadedQuery).mockReturnValueOnce(insertQuery);
    const { result } = renderHook(() => useCompanyProblemCollection("user-1"));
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
      expect.objectContaining({ user_id: "user-1", progress_id: "leetcode-new-problem" }),
    );
    expect(result.current.customProblems[0].id).toBe("custom-saved-problem");
  });

  it("reuses the cached database and custom problems when Practice remounts", async () => {
    mockDatabaseFetch();
    const loadedQuery = {
      select: vi.fn(() => loadedQuery),
      eq: vi.fn(() => loadedQuery),
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
    };
    supabaseMock.from.mockReturnValueOnce(loadedQuery);

    const firstMount = renderHook(() => useCompanyProblemCollection("cache-user"));
    await waitFor(() => expect(firstMount.result.current.loading).toBe(false));
    const fetchCallsAfterFirstMount = fetch.mock.calls.length;
    firstMount.unmount();

    const secondMount = renderHook(() => useCompanyProblemCollection("cache-user"));
    expect(secondMount.result.current.loading).toBe(false);
    expect(secondMount.result.current.collection).toBe(database);
    expect(supabaseMock.from).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledTimes(fetchCallsAfterFirstMount);
  });
});
