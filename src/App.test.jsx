// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import useAuthentication, { AppState } from "./features/auth/useAuthentication";

vi.mock("./features/auth/useAuthentication", () => ({
  default: vi.fn(),
  AppState: {
    UNAUTHENTICATED: "unauthenticated",
    ONBOARDING: "onboarding",
    LOADING: "loading",
    AUTHENTICATED: "authenticated",
  },
}));

vi.mock("./features/auth/SignInPage", () => ({
  default: ({ onBackToGuest }) => (
    <button type="button" onClick={onBackToGuest}>
      Back to demo
    </button>
  ),
}));

vi.mock("./features/dashboard/GuestApp", () => ({
  default: ({ onAuthenticate }) => (
    <button type="button" onClick={() => onAuthenticate("sign-in")}>
      Open sign-in
    </button>
  ),
}));

afterEach(cleanup);

describe("App sign-in navigation", () => {
  beforeEach(() => {
    vi.mocked(useAuthentication).mockReturnValue({
      appState: AppState.UNAUTHENTICATED,
      authAction: "",
      authError: "",
      clearAuthError: vi.fn(),
      handleSignIn: vi.fn(),
      handlePasswordSignIn: vi.fn(),
      handleSignUp: vi.fn(),
      handleSignOut: vi.fn(),
      isSigningIn: false,
      profile: null,
      retryAuthentication: vi.fn(),
      setAppState: vi.fn(),
      setProfile: vi.fn(),
      user: null,
    });
  });

  it("returns to the guest app when browser Back fires on the sign-in page", async () => {
    render(<App />);

    fireEvent.click(await screen.findByRole("button", { name: "Open sign-in" }));
    expect(await screen.findByRole("button", { name: "Back to demo" })).toBeTruthy();

    fireEvent(window, new PopStateEvent("popstate"));

    expect(await screen.findByRole("button", { name: "Open sign-in" })).toBeTruthy();
  });
});
