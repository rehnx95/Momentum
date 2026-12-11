// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import useGuestDailyLog from "./useGuestDailyLog";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("useGuestDailyLog", () => {
  it("starts empty and restores user-entered activity after a reload", async () => {
    const first = renderHook(() => useGuestDailyLog());

    expect(first.result.current.log.custom_tasks).toEqual([]);
    expect(first.result.current.allLogs).toEqual([]);
    expect(first.result.current.currentStreak).toBe(0);

    let task;
    await act(async () => {
      task = await first.result.current.addCustomTask("Reading");
    });
    act(() => {
      first.result.current.updateSlot(task.id, 0, "start", "09:00");
      first.result.current.updateSlot(task.id, 0, "end", "10:00");
    });
    expect(
      JSON.parse(localStorage.getItem("momentum:guest:daily-logs"))[
        first.result.current.date
      ].custom_tasks[0].slots[0],
    ).toEqual({ start: "09:00", end: "10:00" });

    first.unmount();
    const refreshed = renderHook(() => useGuestDailyLog());
    expect(refreshed.result.current.log.custom_tasks[0].name).toBe("Reading");
    expect(refreshed.result.current.studiedMinutes).toBe(60);
    refreshed.unmount();
  });
});
