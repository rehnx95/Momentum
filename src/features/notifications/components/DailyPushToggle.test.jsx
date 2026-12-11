// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pushMocks = vi.hoisted(() => ({
  useDailyPushNotifications: vi.fn(),
  isIosHomeScreenInstallRequired: vi.fn(),
  setEnabled: vi.fn(),
}));

vi.mock("../hooks/useDailyPushNotifications", () => ({
  default: pushMocks.useDailyPushNotifications,
  isIosHomeScreenInstallRequired: pushMocks.isIosHomeScreenInstallRequired,
}));

import DailyPushToggle from "./DailyPushToggle";

afterEach(cleanup);

describe("DailyPushToggle", () => {
  beforeEach(() => {
    pushMocks.isIosHomeScreenInstallRequired.mockReturnValue(false);
    pushMocks.setEnabled.mockReset();
    pushMocks.useDailyPushNotifications.mockReturnValue({
      status: "default",
      busy: false,
      error: "",
      setEnabled: pushMocks.setEnabled,
    });
  });

  it("uses one switch to enable the daily 11 PM notification", () => {
    render(<DailyPushToggle userId="user-1" />);

    fireEvent.click(screen.getByRole("switch", { name: "Daily push notification" }));

    expect(pushMocks.setEnabled).toHaveBeenCalledWith(true);
    expect(screen.getByText(/11:00 PM/)).toBeTruthy();
  });

  it("shows the iOS installation hint instead of the switch", () => {
    pushMocks.isIosHomeScreenInstallRequired.mockReturnValue(true);
    render(<DailyPushToggle userId="user-1" />);

    expect(screen.getByText(/Share menu.*Add to Home Screen/)).toBeTruthy();
    expect(screen.queryByRole("switch")).toBeNull();
  });
});
