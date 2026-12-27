// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const supabaseMock = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock("../../../shared/lib/supabase", () => ({ supabase: supabaseMock }));

import useNavigationPreferences from "./useNavigationPreferences";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

function createSettingsQuery(data = null, saveError = null) {
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    maybeSingle: vi.fn().mockResolvedValue({ data, error: null }),
    upsert: vi.fn().mockResolvedValue({ error: saveError }),
  };
  supabaseMock.from.mockReturnValue(query);
  return query;
}

describe("useNavigationPreferences", () => {
  it("loads saved visibility and persists an updated preference", async () => {
    const query = createSettingsQuery({
      show_tracker: false,
      show_daily_log: true,
      show_people: false,
    });
    const { result } = renderHook(() => useNavigationPreferences("user-1"));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.preferences).toEqual({
      tracker: false,
      companyProblems: true,
      dailyLog: true,
      people: false,
    });

    await act(async () => {
      await result.current.setVisibility("dailyLog", false);
    });

    expect(query.upsert).toHaveBeenCalledWith(
      {
        user_id: "user-1",
        show_tracker: false,
        show_company_problems: true,
        show_daily_log: false,
        show_people: false,
      },
      { onConflict: "user_id" },
    );
    expect(result.current.preferences.dailyLog).toBe(false);
    expect(result.current.error).toBe("");
  });

  it("rolls back a visibility change and reports a save error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    createSettingsQuery(
      { show_tracker: true, show_daily_log: true, show_people: true },
      new Error("offline"),
    );
    const { result } = renderHook(() => useNavigationPreferences("user-1"));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.setVisibility("tracker", false);
    });

    expect(result.current.preferences.tracker).toBe(true);
    expect(result.current.error).toContain("Could not save");
  });
});
