// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppHeader from "./AppHeader";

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
    expect(screen.getByRole("button", { name: "Activity Log" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "People" })).toBeNull();
    expect(screen.getByRole("button", { name: "Profile" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
  });

  it("shows a sign-in action instead of sign out to guests", () => {
    const onSignIn = vi.fn();
    renderHeader({ isAuthenticated: false, onSignIn });

    fireEvent.click(screen.getByRole("button", { name: "Sign in or sign up" }));

    expect(onSignIn).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });
});
