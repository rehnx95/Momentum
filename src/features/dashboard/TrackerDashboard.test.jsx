// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TrackerDashboard from "./TrackerDashboard";

vi.mock("../../shared/components/AppHeader", () => ({ default: () => null }));
vi.mock("./components/TrackerControls", () => ({ default: () => null }));
vi.mock("../sheets/components/SheetSwitcher", () => ({ default: () => null }));
vi.mock("../problem-tracker/components/ProblemTree", () => ({
  ProblemRow: ({ prob, showBuiltinMetadata }) => (
    <div data-testid="random-problem" data-show-builtin-metadata={showBuiltinMetadata}>
      {prob.title}
    </div>
  ),
  StepRow: ({ showBuiltinMetadata }) => (
    <div data-testid="tracker-step" data-show-builtin-metadata={showBuiltinMetadata} />
  ),
}));

function createContext(selectedSheet) {
  return {
    activeFilter: "all",
    askConfirmation: vi.fn(),
    authError: "",
    chipActive: vi.fn(),
    collapseAll: vi.fn(),
    deletingSheetId: null,
    doneCount: 1,
    downloadSampleFormat: vi.fn(),
    expandAll: vi.fn(),
    expandedSteps: new Set(),
    expandedSubs: new Set(),
    filteredSteps: [],
    handleRemoveSheet: vi.fn(),
    handleSkip: vi.fn(),
    handleToggle: vi.fn(),
    handleUploadSheet: vi.fn(),
    headerProps: {},
    hideSkipped: false,
    importProgress: vi.fn(),
    progressError: "",
    progressState: (id) => {
      if (id.endsWith("-p1")) return "done";
      if (id.endsWith("-p2") || id.endsWith("-p124")) return "skipped";
      return "todo";
    },
    renderDialog: () => null,
    reset: vi.fn(),
    search: "",
    selectedSheet,
    setActiveFilter: vi.fn(),
    setHideSkipped: vi.fn(),
    setProgressError: vi.fn(),
    setSearch: vi.fn(),
    setSelectedSheetId: vi.fn(),
    sheetError: "",
    sheetProblems: [
      { id: "dsa::arrays::array-p1", difficulty: "Easy" },
      { id: "dsa::arrays::array-p2", difficulty: "Easy" },
      { id: "dsa::arrays::array-p17", difficulty: "Medium" },
      { id: "dsa::arrays::array-p124", difficulty: "Hard" },
    ],
    sheets: [],
    skippedCount: 2,
    theme: "dark",
    todoCount: 1,
    totalProblems: 4,
    toggleStep: vi.fn(),
    toggleSub: vi.fn(),
    uploadSheetInput: { current: null },
    uploadingSheet: false,
  };
}

afterEach(cleanup);

describe("TrackerDashboard built-in progress gauge", () => {
  it("shows the gauge only for the built-in DSA sheet", () => {
    render(
      <TrackerDashboard context={createContext({ title: "DSA", builtinTemplateId: "dsa" })} />,
    );

    expect(screen.getByRole("img", { name: "1 of 4 problems solved, 2 skipped" })).toBeTruthy();
    expect(screen.getByText("Solved")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Easy: 1 solved out of 2" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Medium: 0 solved out of 1" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Hard: 0 solved out of 1" })).toBeTruthy();
    for (const name of ["Easy", "Medium", "Hard"]) {
      const tileClassName = screen.getByRole("group", { name: new RegExp(`^${name}:`) }).className;
      expect(tileClassName).toContain("bg-page");
      expect(tileClassName).toContain("border-[var(--border)]");
    }
    const dsaGauge = screen.getByRole("img", { name: "1 of 4 problems solved, 2 skipped" });
    const difficultyColors = [...dsaGauge.querySelectorAll("g[transform^='rotate(']")].map(
      (segment) => segment.querySelectorAll("circle")[1].getAttribute("stroke"),
    );
    expect(difficultyColors).toEqual(["#34D399", "#FFA116", "#FB7185"]);
    const resetButton = screen.getByRole("button", { name: "Reset DSA progress" });
    expect(resetButton.hasAttribute("title")).toBe(false);
    expect(resetButton.getAttribute("aria-describedby")).toBeTruthy();
    const tooltip = document.querySelector('[role="tooltip"]');
    expect(tooltip.textContent).toBe("Reset");
    expect(tooltip.parentElement).toBe(document.body);
    vi.spyOn(resetButton.closest(".app-tooltip-anchor"), "getBoundingClientRect").mockReturnValue({
      top: 120,
      left: 80,
      width: 20,
    });
    vi.spyOn(tooltip, "getBoundingClientRect").mockReturnValue({
      width: 100,
      height: 20,
    });
    fireEvent.mouseEnter(resetButton);
    expect(tooltip.style.position).toBe("fixed");
    expect(tooltip.style.top).toBe("92px");
    expect(tooltip.style.left).toBe("40px");
    expect(resetButton.closest(".app-tooltip-anchor").parentElement.className).toContain(
      "items-center",
    );
    const solvedArcs = document.querySelectorAll("svg circle[stroke-dasharray]");
    expect(solvedArcs[1].style.transition).toBe(
      "stroke-dasharray 900ms cubic-bezier(0.16, 1, 0.3, 1)",
    );
  });

  it("confirms before resetting DSA progress", async () => {
    const context = createContext({ title: "DSA", builtinTemplateId: "dsa" });
    context.askConfirmation.mockResolvedValue(true);
    render(<TrackerDashboard context={context} />);

    fireEvent.click(screen.getByRole("button", { name: "Reset DSA progress" }));

    await waitFor(() => {
      expect(context.reset).toHaveBeenCalledWith(context.sheetProblems.map(({ id }) => id));
    });
  });

  it("shows the same difficulty progress card for the built-in Backend sheet", () => {
    const context = createContext({ title: "Backend", builtinTemplateId: "backend" });
    context.filteredSteps = [{ id: "step-1" }];
    render(<TrackerDashboard context={context} />);

    expect(screen.getByRole("img", { name: "1 of 4 problems solved, 2 skipped" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Easy: 1 solved out of 2" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reset Backend progress" })).toBeTruthy();
    expect(screen.getByTestId("tracker-step").getAttribute("data-show-builtin-metadata")).toBe(
      "true",
    );
  });

  it.each([
    ["DSA", { title: "DSA", builtinTemplateId: "dsa" }, "true"],
    ["Backend", { title: "Backend", builtinTemplateId: "backend" }, "true"],
    ["Custom", { title: "Custom", customId: "custom-1" }, "false"],
  ])("shows built-in metadata only for %s", (_title, selectedSheet, expectedValue) => {
    const context = createContext(selectedSheet);
    context.filteredSteps = [{ id: "step-1" }];
    render(<TrackerDashboard context={context} />);

    expect(screen.getByTestId("tracker-step").getAttribute("data-show-builtin-metadata")).toBe(
      expectedValue,
    );
  });

  it("shows only the selected problem while random mode is active", () => {
    const context = createContext({ title: "DSA", builtinTemplateId: "dsa" });
    context.randomQuestionActive = true;
    context.filteredSteps = [
      {
        id: "topic-stack-queues",
        title: "Stack and Queues",
        subsections: [
          {
            id: "subsection-stack",
            problems: [{ id: "largest-rectangle", title: "Largest Rectangle in Histogram" }],
          },
        ],
      },
    ];
    render(<TrackerDashboard context={context} />);

    expect(screen.getByTestId("random-problem").textContent).toBe("Largest Rectangle in Histogram");
    expect(screen.getByTestId("random-problem").getAttribute("data-show-builtin-metadata")).toBe(
      "true",
    );
    expect(screen.queryByTestId("tracker-step")).toBeNull();
    expect(screen.queryByText("Stack and Queues")).toBeNull();
  });

  it("shows the two-status progress card for a custom sheet", () => {
    const title = "Custom";
    const selectedSheet = { title, customId: "custom-1" };
    const { container } = render(<TrackerDashboard context={createContext(selectedSheet)} />);

    const gauge = screen.getByRole("img", { name: "1 done, 1 to do, 2 skipped" });
    expect(gauge.textContent).toContain("1/4");
    expect(gauge.querySelector("#progress-gauge-arc-mask")).toBeTruthy();
    const arcColors = [...gauge.querySelectorAll("circle")].map((circle) =>
      circle.getAttribute("stroke"),
    );
    expect(new Set(arcColors).size).toBe(2);
    const gaugeSegments = [...gauge.querySelectorAll('g[transform^="rotate("]')];
    const lastSegment = gaugeSegments[gaugeSegments.length - 1];
    const lastSegmentRotation = Number(
      lastSegment.getAttribute("transform").match(/rotate\(([-\d.]+)/)[1],
    );
    const lastSegmentArcLength = Number(
      lastSegment.querySelectorAll("circle")[1].getAttribute("stroke-dasharray").split(" ")[0],
    );
    const fullArcEnd = lastSegmentRotation + (lastSegmentArcLength / (2 * Math.PI * 42)) * 360;
    expect(fullArcEnd).toBeCloseTo(225 + 254 + 2 * 8, 5);
    const doneTile = screen.getByRole("group", { name: "Done: 1" });
    const todoTile = screen.getByRole("group", { name: "To Do: 1" });
    expect(doneTile.parentElement.className).toContain("justify-start");
    expect(doneTile.className).toContain("h-[44px]");
    expect(todoTile.className).toContain("h-[44px]");
    expect(doneTile.className).toContain("bg-page");
    expect(todoTile.className).toContain("bg-page");
    expect(doneTile.className).toContain("border-[var(--border)]");
    expect(todoTile.className).toContain("border-[var(--border)]");
    expect(screen.getByText(/Skipped/)).toBeTruthy();
    expect(screen.getByRole("button", { name: `Reset ${title} progress` })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Reset DSA progress" })).toBeNull();
    expect(container.querySelector(".tracker-sheet-progress").textContent).not.toContain("25%");
  });

  it("keeps the existing progress display for other built-in sheets", () => {
    const { container } = render(
      <TrackerDashboard context={createContext({ title: "Other", builtinTemplateId: "other" })} />,
    );

    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector(".tracker-sheet-progress").textContent).toContain("25%");
  });

  it("does not show stale sheet progress when no sheet is selected", () => {
    const { container } = render(<TrackerDashboard context={createContext(null)} />);
    expect(container.querySelector(".tracker-sheet-progress")).toBeNull();
    expect(screen.queryByText("Sheet progress")).toBeNull();
  });

  it("uses theme-aware surfaces and text in the tracker progress card", () => {
    const { container } = render(
      <TrackerDashboard context={createContext({ title: "DSA", builtinTemplateId: "dsa" })} />,
    );
    const gauge = screen.getByRole("img", { name: "1 of 4 problems solved, 2 skipped" });

    expect(gauge.parentElement.className).toContain("bg-[var(--surface-raised)]");
    expect(gauge.querySelector(".text-\\[var\\(--text\\)\\]")).toBeTruthy();
    expect(container.querySelector(".tracker-sheet-progress").className).toContain(
      "bg-[var(--surface)]",
    );
  });

  it("determines built-in features by template type, not its display title", () => {
    render(
      <TrackerDashboard
        context={createContext({
          title: "Backend",
          builtinTemplateId: "dsa",
          customId: "backend-copy",
        })}
      />,
    );

    expect(screen.getByRole("group", { name: "Easy: 1 solved out of 2" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Done: 1" })).toBeNull();
  });
});
