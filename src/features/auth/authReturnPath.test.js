// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { consumeAuthReturnPath, saveAuthReturnPath } from "./authReturnPath";

afterEach(() => {
  sessionStorage.clear();
  window.history.replaceState({}, "", "/");
});

describe("auth return path", () => {
  it("restores the current app route after an OAuth redirect", () => {
    window.history.replaceState({}, "", "/daily-log?view=trends");
    saveAuthReturnPath();
    window.history.replaceState({}, "", "/");

    expect(consumeAuthReturnPath()).toBe("/daily-log?view=trends");
    expect(consumeAuthReturnPath()).toBe("");
  });

  it("rejects an external redirect target", () => {
    sessionStorage.setItem("momentum:auth-return-path", "//example.com");

    expect(consumeAuthReturnPath()).toBe("");
  });
});
