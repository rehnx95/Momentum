// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const guestFixtures = vi.hoisted(() => ({
  sheet: {
    steps: [
      {
        id: "step-1",
        title: "Basics",
        subsections: [
          {
            id: "sub-1",
            title: "Arrays",
            problems: [{ id: "two-sum", title: "Two Sum" }],
          },
        ],
      },
    ],
  },
  practiceCollection: {
    schema_version: 3,
    companies: [{ id: "alpha", name: "Alpha" }],
    durations: [{ id: "all", label: "All" }],
    problems: [
      {
        id: "1",
        progress_id: "two-sum",
        title: "Two Sum",
        leetcode_url: "https://leetcode.com/problems/two-sum/",
        practice_url: null,
        article_url: null,
        youtube_url: null,
        difficulty: "Easy",
        companies: { alpha: { all: { frequency: 50 } } },
      },
    ],
  },
}));

vi.mock("../company-problems/hooks/useCompanyProblemCollection", () => ({
  default: () => ({
    collection: guestFixtures.practiceCollection,
    customProblems: [],
    loading: false,
    saving: false,
    error: "",
    setError: vi.fn(),
    addProblem: vi.fn(),
  }),
}));

vi.mock("../sheets/data/bootstrapBuiltInSheets", () => ({
  getBuiltInSheetOptions: () => [{ id: "dsa", title: "DSA" }],
  loadBuiltInSheet: vi.fn(async () => ({
    id: "dsa",
    title: "DSA",
    sheet: guestFixtures.sheet,
  })),
}));

vi.mock("../people/hooks/usePublicProfile", () => ({
  default: () => ({
    copiedProfileLink: false,
    copyProfileLink: vi.fn(),
    error: "",
    heatmap: { username: "", activity: {}, years: [] },
    heatmapYear: null,
    loading: false,
    profile: null,
    setHeatmapYear: vi.fn(),
  }),
}));

import GuestApp from "./GuestApp";

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState({}, "", "/");
});

describe("GuestApp", () => {
  it("updates and restores built-in progress without requiring an account", async () => {
    const onAuthenticate = vi.fn();
    const view = render(<GuestApp onAuthenticate={onAuthenticate} />);

    fireEvent.click(await screen.findByRole("button", { name: "Expand all" }));
    expect(screen.queryByText(/Demo mode:/)).toBeNull();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Mark Two Sum as done" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.getByRole("checkbox", { name: "Mark Two Sum as not done" }).getAttribute("aria-checked"),
    ).toBe("true");
    expect(screen.getByRole("img", { name: "1 of 1 problems solved, 0 skipped" })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("momentum:guest:progress"))["dsa::two-sum"]).toBe("done");

    view.unmount();
    render(<GuestApp onAuthenticate={onAuthenticate} />);
    expect(await screen.findByRole("checkbox", { name: "Mark Two Sum as not done" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "1 of 1 problems solved, 0 skipped" })).toBeTruthy();
    expect(onAuthenticate).not.toHaveBeenCalled();
  });

  it("updates the Practice progress count when a guest solves a problem", async () => {
    window.history.replaceState({}, "", "/practice");
    render(<GuestApp onAuthenticate={vi.fn()} />);

    const search = screen.getByRole("textbox", { name: "Search practice problems" });
    fireEvent.change(search, { target: { value: "Two Sum" } });
    const checkbox = await screen.findByRole("checkbox", { name: "Mark Two Sum as done" });
    const progressGauge = screen.getByRole("img", { name: /problems solved/ });
    const initialProgress = progressGauge.getAttribute("aria-label");
    expect(initialProgress).toBe("0 of 1 problems solved, 0 skipped");

    fireEvent.click(checkbox);

    expect(await screen.findByRole("img", { name: "1 of 1 problems solved, 0 skipped" })).toBeTruthy();
  });

  it("keeps the guest People prompt closed after restoring focus to search", async () => {
    window.history.replaceState({}, "", "/people");
    render(<GuestApp onAuthenticate={vi.fn()} />);

    const search = screen.getByRole("textbox", { name: "Search by username" });
    search.focus();
    fireEvent.click(search);
    expect(await screen.findByRole("dialog")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Close sign-in prompt" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(search);

    fireEvent.click(search);
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("uses the signed-in profile layout with local guest progress", async () => {
    window.history.replaceState({}, "", "/profile");
    render(<GuestApp onAuthenticate={vi.fn()} />);

    expect(await screen.findByRole("heading", { name: "Guest" }, { timeout: 10000 })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Sheet progress" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Keep your progress" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Navigation preferences" })).toBeNull();
    expect(screen.getByText("0 problems solved in the last year")).toBeTruthy();
  });

  it("shows shared Daily Log views and persists guest edits locally", async () => {
    window.history.replaceState({}, "", "/daily-log");
    const onAuthenticate = vi.fn();
    const view = render(<GuestApp onAuthenticate={onAuthenticate} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Full Log" }, { timeout: 10000 }),
    );
    expect(screen.getByRole("heading", { name: "Full Log" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Trends" }));
    expect(screen.getByRole("heading", { name: "Trends" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Daily Log" }));
    fireEvent.change(screen.getByRole("textbox", { name: "New activity" }), {
      target: { value: "Guest project" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add", exact: true }));
    expect(await screen.findByText("Guest project")).toBeTruthy();
    await waitFor(() => {
      const savedLogs = JSON.parse(localStorage.getItem("momentum:guest:daily-logs"));
      expect(Object.values(savedLogs).some((log) => log.custom_tasks.some((task) => task.name === "Guest project"))).toBe(true);
    });
    expect(onAuthenticate).not.toHaveBeenCalled();

    view.unmount();
    render(<GuestApp onAuthenticate={onAuthenticate} />);
    expect(await screen.findByText("Guest project")).toBeTruthy();
  });
});
