import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { afterEach, describe, expect, it } from "vitest";
import useAuthenticatedNavigation from "./useAuthenticatedNavigation";

function installBrowserStub(pathname = "/") {
  const location = { pathname, origin: "https://momentum.test" };
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      location,
      history: {
        pushState: (_state, _title, path) => {
          location.pathname = path;
        },
        replaceState: (_state, _title, path) => {
          location.pathname = path;
        },
      },
      addEventListener() {},
      removeEventListener() {},
    },
  });
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: { getItem: () => null, removeItem() {} },
  });
}

describe("useAuthenticatedNavigation", () => {
  afterEach(() => {
    delete globalThis.window;
    delete globalThis.sessionStorage;
  });

  it("tracks authenticated routes and returns from a public profile", () => {
    installBrowserStub();
    let navigation;

    function HookHarness() {
      navigation = useAuthenticatedNavigation();
      return null;
    }

    let renderer;
    act(() => {
      renderer = TestRenderer.create(React.createElement(HookHarness));
    });

    act(() => navigation.navigateTo("/daily-log"));
    expect(navigation.dailyLogPage).toBe(true);

    act(() => navigation.navigateTo("/practice"));
    expect(navigation.companyProblemsPage).toBe(true);
    expect(window.location.pathname).toBe("/practice");

    act(() => navigation.navigateTo("/companies"));
    expect(navigation.companyProblemsPage).toBe(true);
    expect(window.location.pathname).toBe("/practice");

    act(() => navigation.openPublicProfile("Rehan"));
    expect(navigation.selectedPublicUsername).toBe("rehan");

    act(() => navigation.returnFromPublicProfile());
    expect(navigation.peopleSearchPage).toBe(true);
    expect(window.location.pathname).toBe("/people");

    act(() => renderer.unmount());
  });

  it("uses the first visible section as Home when Tracker is hidden", () => {
    installBrowserStub();
    let navigation;

    function HookHarness() {
      navigation = useAuthenticatedNavigation("/daily-log");
      return null;
    }

    let renderer;
    act(() => {
      renderer = TestRenderer.create(React.createElement(HookHarness));
    });

    expect(navigation.dailyLogPage).toBe(true);
    act(() => navigation.navigateTo("/"));
    expect(window.location.pathname).toBe("/daily-log");
    expect(navigation.dailyLogPage).toBe(true);

    act(() => navigation.navigateTo("/tracker"));
    expect(window.location.pathname).toBe("/tracker");
    expect(navigation.trackerPage).toBe(true);

    act(() => renderer.unmount());
  });
});
