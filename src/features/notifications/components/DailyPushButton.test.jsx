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

import DailyPushButton from "./DailyPushButton";

afterEach(cleanup);

describe("DailyPushButton", () => {
  beforeEach(() => {
    pushMocks.isIosHomeScreenInstallRequired.mockReturnValue(false);
    pushMocks.setEnabled.mockReset();
    pushMocks.setEnabled.mockResolvedValue(true);
    pushMocks.useDailyPushNotifications.mockReturnValue({
      status: "default",
      busy: false,
      error: "",
      setEnabled: pushMocks.setEnabled,
    });
  });

  it("uses a changing bell icon instead of a switch", async () => {
    const view = render(<DailyPushButton userId="user-1" />);
    const offButton = screen.getByRole("button", {
      name: "Turn on daily 11 PM notification",
    });

    expect(offButton.getAttribute("aria-pressed")).toBe("false");
    expect(offButton.querySelector("svg")?.classList.contains("lucide-bell-off")).toBe(true);
    expect(screen.queryByRole("switch")).toBeNull();

    fireEvent.click(offButton);
    expect(pushMocks.setEnabled).toHaveBeenCalledWith(true);

    pushMocks.useDailyPushNotifications.mockReturnValue({
      status: "subscribed",
      busy: false,
      error: "",
      setEnabled: pushMocks.setEnabled,
    });
    view.rerender(<DailyPushButton userId="user-1" />);

    const onButton = screen.getByRole("button", {
      name: "Turn off daily 11 PM notification",
    });
    expect(onButton.getAttribute("aria-pressed")).toBe("true");
    expect(onButton.querySelector("svg")?.classList.contains("lucide-bell")).toBe(true);
  });

  it("shows the iOS installation hint when the icon is clicked", () => {
    pushMocks.isIosHomeScreenInstallRequired.mockReturnValue(true);
    render(<DailyPushButton userId="user-1" />);

    fireEvent.click(screen.getByRole("button", { name: "Turn on daily 11 PM notification" }));

    expect(screen.getByRole("status").textContent).toMatch(/add Momentum to your Home Screen/);
    expect(pushMocks.setEnabled).not.toHaveBeenCalled();
  });
});
