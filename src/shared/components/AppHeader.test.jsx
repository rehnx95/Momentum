// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppHeader from "./AppHeader";

vi.mock("../../features/notifications/components/DailyPushButton", () => ({
  default: () => <button type="button" aria-label="Notification control" />,
}));

afterEach(cleanup);

function renderHeader(props = {}) {
  return render(
    <AppHeader active="profile" onNavigate={vi.fn()} theme="dark" setTheme={vi.fn()} {...props} />,
  );
}

describe("AppHeader navigation", () => {
  it("hides only the sections disabled by navigation preferences", () => {
    renderHeader({
      isAuthenticated: true,
      navigationPreferences: { tracker: false, dailyLog: true, people: false },
    });

    expect(screen.queryByRole("button", { name: "Tracker" })).toBeNull();
    expect(screen.getByRole("button", { name: "Practice" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Activity Log" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "People" })).toBeNull();
    expect(screen.getByRole("button", { name: "Profile" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
  });

  it("places Practice beside Tracker and respects its visibility preference", () => {
    const onNavigate = vi.fn();
    renderHeader({
      active: "company-problems",
      onNavigate,
      navigationPreferences: { tracker: true, companyProblems: true },
    });

    const tracker = screen.getByRole("button", { name: "Tracker" });
    const practice = screen.getByRole("button", { name: "Practice" });
    expect(
      tracker.compareDocumentPosition(practice) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(practice);
    expect(onNavigate).toHaveBeenCalledWith("/practice");

    cleanup();
    renderHeader({
      navigationPreferences: { tracker: true, companyProblems: false },
    });
    expect(screen.queryByRole("button", { name: "Practice" })).toBeNull();
  });

  it("shows a sign-in action instead of sign out to guests", () => {
    const onSignIn = vi.fn();
    renderHeader({ isAuthenticated: false, onSignIn });

    fireEvent.click(screen.getByRole("button", { name: "Sign in or sign up" }));

    expect(onSignIn).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });

  it("places notifications between connection status and theme controls", () => {
    renderHeader({
      isAuthenticated: true,
      userId: "user-1",
      offlineSync: {
        online: true,
        pendingCount: 0,
        syncing: false,
        message: "",
        retrySync: vi.fn(),
      },
    });

    const connection = screen.getByRole("button", { name: /Connection status:/ });
    const notification = screen.getByRole("button", { name: "Notification control" });
    const theme = screen.getByRole("button", { name: "Switch to light mode" });

    expect(
      connection.compareDocumentPosition(notification) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      notification.compareDocumentPosition(theme) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
