// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const collectionMock = vi.hoisted(() => vi.fn());

vi.mock("../../shared/components/AppHeader", () => ({ default: () => null }));
vi.mock("./hooks/useCompanyProblemCollection", () => ({
  default: (...args) => collectionMock(...args),
}));
vi.mock("../problem-tracker/components/ProblemTree", () => ({
  ProblemRow: ({ prob, state, onToggle, onSkip }) => (
    <div data-testid="company-problem-row">
      <span>{prob.title}</span>
      <span>{prob.frequency}</span>
      <span>{state}</span>
      <button type="button" onClick={() => onToggle(prob.id)}>
        Solve {prob.title}
      </button>
      <button type="button" onClick={() => onSkip(prob.id)}>
        Skip {prob.title}
      </button>
    </div>
  ),
}));

import CompanyProblemsPage from "./CompanyProblemsPage";
import { COMPANY_PROBLEMS_ADMIN_ID } from "./config";

const database = {
  schema_version: 3,
  companies: [
    { id: "alpha", name: "Alpha" },
    { id: "beta", name: "Beta" },
  ],
  durations: [
    { id: "all", label: "All" },
    { id: "thirty-days", label: "30 days" },
  ],
  problems: [
    {
      id: "1",
      progress_id: "tracker-two-sum",
      title: "Two Sum",
      leetcode_url: "https://leetcode.com/problems/two-sum/",
      practice_url: null,
      article_url: null,
      youtube_url: null,
      difficulty: "Easy",
      companies: {
        alpha: {
          all: { frequency: 50 },
          "thirty-days": { frequency: 25 },
        },
        beta: { all: { frequency: 80 } },
      },
    },
    {
      id: "2",
      progress_id: "tracker-add-two",
      title: "Add Two Numbers",
      leetcode_url: "https://leetcode.com/problems/add-two-numbers/",
      practice_url: null,
      article_url: null,
      youtube_url: null,
      difficulty: "Medium",
      companies: { beta: { all: { frequency: 90 } } },
    },
  ],
};

function renderPage({ progress = {}, collection = database, loading = false, ...props } = {}) {
  const addProblem = vi.fn().mockResolvedValue({ id: "custom-added" });
  collectionMock.mockReturnValue({
    collection,
    customProblems: [],
    loading,
    saving: false,
    error: "",
    setError: vi.fn(),
    addProblem,
  });
  const getState = (id) => progress[id] || "todo";
  const onToggle = vi.fn();
  const onSkip = vi.fn();
  render(
    <CompanyProblemsPage
      headerProps={{}}
      theme="dark"
      userId={COMPANY_PROBLEMS_ADMIN_ID}
      getState={getState}
      onToggle={onToggle}
      onSkip={onSkip}
      trackerSheetId="custom-dsa"
      trackerProblemIdsBySlug={{
        "two-sum": "tracker-two-sum",
        "add-two-numbers": "tracker-add-two",
        "new-problem": "tracker-new-problem",
      }}
      {...props}
    />,
  );
  return { addProblem, onToggle, onSkip };
}

function createLargeDatabase(problemCount) {
  return {
    ...database,
    problems: [
      ...database.problems,
      ...Array.from({ length: problemCount }, (_, index) => ({
        id: `generated-${index}`,
        progress_id: `generated-${index}`,
        title: `Generated Problem ${index}`,
        leetcode_url: `https://leetcode.com/problems/generated-${index}/`,
        practice_url: null,
        article_url: null,
        youtube_url: null,
        difficulty: "Easy",
        companies: { alpha: { all: { frequency: 1 } } },
      })),
    ],
  };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState({}, "", "/");
  vi.clearAllMocks();
});

describe("CompanyProblemsPage", () => {
  it("does not show add controls to non-admin users", () => {
    renderPage({ userId: "another-user" });

    expect(screen.queryByRole("button", { name: "Add problem" })).toBeNull();
  });

  it("keeps loaded problems visible while company collections sync", () => {
    renderPage({ loading: true });

    expect(screen.getAllByTestId("company-problem-row")).toHaveLength(2);
    expect(screen.getByRole("status").textContent).toContain("Syncing company problem collections");
  });

  it("uses a single-column practice skeleton without duplicating the live search field", () => {
    window.history.replaceState({}, "", "/practice");
    renderPage({ collection: null, loading: true });

    expect(document.querySelector(".sk-practice-inline")).toBeTruthy();
    expect(document.querySelector(".sk-practice-inline .sk-tracker-side")).toBeNull();
    expect(screen.queryByRole("textbox", { name: "Search practice problems" })).toBeNull();
  });

  it("shows top companies as cards and opens the full company list", () => {
    const largeCompanyDatabase = {
      ...database,
      companies: [
        ...database.companies,
        { id: "amazon", name: "Amazon" },
        { id: "microsoft", name: "Microsoft" },
        { id: "google", name: "Google" },
        { id: "meta", name: "Meta" },
        { id: "uber", name: "Uber" },
        { id: "atlassian", name: "Atlassian" },
        { id: "adobe", name: "Adobe" },
        { id: "goldman-sachs", name: "Goldman Sachs" },
        { id: "flipkart", name: "Flipkart" },
        { id: "phonepe", name: "PhonePe" },
      ],
    };
    renderPage({ collection: largeCompanyDatabase });

    fireEvent.click(screen.getByRole("combobox", { name: "Filter by company" }));
    expect(document.querySelectorAll('[role="option"]')).toHaveLength(11);
    fireEvent.click(screen.getByRole("button", { name: "Show full list" }));

    expect(screen.getByRole("heading", { name: "All companies" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Practice progress" })).toBeNull();
    expect(screen.getByRole("searchbox", { name: "Search companies" })).toBeTruthy();
    expect(document.querySelectorAll(".company-directory-card")).toHaveLength(12);

    fireEvent.click(screen.getByRole("combobox", { name: "Sort companies" }));
    expect(screen.getByRole("option", { name: "Highest questions" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Lowest questions" })).toBeTruthy();
    fireEvent.click(screen.getByRole("option", { name: "Highest questions" }));

    fireEvent.change(screen.getByRole("searchbox", { name: "Search companies" }), {
      target: { value: "Amazon" },
    });
    expect(document.querySelectorAll(".company-directory-card")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Back to practice" }));
    expect(screen.queryByRole("heading", { name: "All companies" })).toBeNull();
  });

  it("renders the custom icon-led filters with the reference labels", () => {
    renderPage();

    const companyFilter = screen.getByRole("combobox", { name: "Filter by company" });
    fireEvent.click(companyFilter);
    expect(screen.getByRole("option", { name: "All companies" })).toBeTruthy();
    expect(companyFilter.closest(".custom-dropdown").className).toContain(
      "company-problems-filter",
    );
    fireEvent.click(screen.getByRole("option", { name: "All companies" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Filter by duration" }));
    expect(screen.getByRole("option", { name: "Any time" })).toBeTruthy();
    fireEvent.click(screen.getByRole("combobox", { name: "Filter by duration" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Sort by frequency" }));
    expect(screen.getByRole("option", { name: "Most frequent" })).toBeTruthy();
    const addProblemButton = screen.getByRole("button", { name: "Add problem" });
    expect(addProblemButton.textContent).toBe("");
    expect(addProblemButton.querySelector("svg")).toBeTruthy();
    const selectorRow = document.querySelector(".company-problems-selectors");
    const search = screen.getByRole("textbox", { name: "Search practice problems" });
    const statusFilters = screen.getByRole("group", { name: "Filter problems" });
    expect(selectorRow.closest(".page-head")).toBe(search.closest(".page-head"));
    expect(selectorRow.querySelectorAll(".custom-dropdown-trigger")).toHaveLength(3);
    expect(search.parentElement.className).toBe("relative w-full sm:w-72");
    expect(
      selectorRow.compareDocumentPosition(statusFilters) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    const problemCount = screen.getByText("2 problems");
    expect(problemCount.closest(".tracker-filter-set")).toBeNull();
    expect(problemCount.parentElement).toBe(addProblemButton.closest(".tracker-bulk-actions"));
    expect(
      addProblemButton.compareDocumentPosition(problemCount) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(companyFilter.querySelector(".custom-dropdown-leading-icon")).toBeTruthy();
  });

  it("filters by company and duration while progress covers all companies", () => {
    renderPage({ progress: { "custom-dsa::tracker-two-sum": "done" } });

    expect(screen.getByRole("heading", { name: "Practice progress" })).toBeTruthy();
    expect(screen.queryByText("All companies progress")).toBeNull();
    expect(screen.getByRole("img", { name: "1 of 2 problems solved, 0 skipped" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Easy: 1 solved out of 1" })).toBeTruthy();
    expect(screen.getAllByTestId("company-problem-row")).toHaveLength(2);

    fireEvent.click(screen.getByRole("combobox", { name: "Filter by company" }));
    fireEvent.click(screen.getByRole("option", { name: "Alpha" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Filter by duration" }));
    fireEvent.click(screen.getByRole("option", { name: "30 days" }));

    expect(screen.getAllByTestId("company-problem-row")).toHaveLength(1);
    expect(screen.getByText("25")).toBeTruthy();
    expect(screen.getByText("done")).toBeTruthy();
    expect(screen.getByRole("img", { name: "1 of 2 problems solved, 0 skipped" })).toBeTruthy();
  });

  it("picks one filtered problem at random and restores the list when cleared", () => {
    renderPage();

    const randomButton = screen.getByRole("button", { name: "Pick random" });
    expect(screen.queryByText("All companies · All")).toBeNull();
    expect(screen.getAllByTestId("company-problem-row")).toHaveLength(2);

    fireEvent.click(randomButton);

    expect(randomButton.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByTestId("company-problem-row")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Clear pick random" }));

    expect(randomButton.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getAllByTestId("company-problem-row")).toHaveLength(2);
  });

  it("restores the random problem after the Practice page is remounted", () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Pick random" }));
    const selectedTitle = screen
      .getByTestId("company-problem-row")
      .querySelector("span").textContent;

    cleanup();
    renderPage();

    expect(screen.getByRole("button", { name: "Pick random" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getAllByTestId("company-problem-row")).toHaveLength(1);
    expect(screen.getByTestId("company-problem-row").querySelector("span").textContent).toBe(
      selectedTitle,
    );
  });

  it("paginates below the list and changes the number of problems per page", () => {
    const expandedDatabase = createLargeDatabase(250);
    renderPage({ collection: expandedDatabase });

    expect(screen.getAllByTestId("company-problem-row")).toHaveLength(50);
    const pagination = screen.getByRole("navigation", { name: "Problem list pagination" });
    expect(
      screen.getAllByTestId("company-problem-row")[49].compareDocumentPosition(pagination) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Go to page 6" })).toBeTruthy();
    expect(screen.getByText("…")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
    expect(screen.getAllByTestId("company-problem-row")).toHaveLength(50);

    fireEvent.click(screen.getByRole("combobox", { name: "Problems per page" }));
    fireEvent.click(screen.getByRole("option", { name: "25 per page" }));
    expect(screen.getAllByTestId("company-problem-row")).toHaveLength(25);
    fireEvent.click(screen.getByRole("button", { name: "Go to page 3" }));
    expect(screen.getAllByTestId("company-problem-row")).toHaveLength(25);
  });

  it("restores filters, search, page size, and current page after remounting", () => {
    const expandedDatabase = createLargeDatabase(55);
    renderPage({ collection: expandedDatabase });

    fireEvent.click(screen.getByRole("combobox", { name: "Filter by company" }));
    fireEvent.click(screen.getByRole("option", { name: "Alpha" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Search practice problems" }), {
      target: { value: "Generated" },
    });
    fireEvent.click(screen.getByRole("combobox", { name: "Problems per page" }));
    fireEvent.click(screen.getByRole("option", { name: "25 per page" }));
    fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));

    expect(screen.getAllByTestId("company-problem-row")).toHaveLength(25);
    cleanup();
    renderPage({ collection: expandedDatabase });

    expect(screen.getByRole("combobox", { name: "Filter by company" }).textContent).toContain(
      "Alpha",
    );
    expect(screen.getByRole("textbox", { name: "Search practice problems" }).value).toBe(
      "Generated",
    );
    expect(screen.getByRole("combobox", { name: "Problems per page" }).textContent).toContain(
      "25 per page",
    );
    expect(screen.getByRole("button", { name: "Go to page 2" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getAllByTestId("company-problem-row")).toHaveLength(25);
  });

  it("sorts by frequency and sends tracker-shared IDs for solve and skip", () => {
    const { onToggle, onSkip } = renderPage();

    const rows = screen.getAllByTestId("company-problem-row");
    expect(rows[0].textContent).toContain("Add Two Numbers");
    expect(rows[1].textContent).toContain("Two Sum");

    fireEvent.click(screen.getByRole("button", { name: "Solve Two Sum" }));
    fireEvent.click(screen.getByRole("button", { name: "Skip Add Two Numbers" }));

    expect(onToggle).toHaveBeenCalledWith("custom-dsa::tracker-two-sum");
    expect(onSkip).toHaveBeenCalledWith("custom-dsa::tracker-add-two");
  });

  it("uses the Tracker hide/show skipped labels and eye icons", () => {
    renderPage();

    const hideButton = screen.getByRole("button", { name: "Hide skipped problems" });
    expect(hideButton.querySelector(".lucide-eye-off")).toBeTruthy();
    fireEvent.click(hideButton);

    const showButton = screen.getByRole("button", { name: "Show skipped problems" });
    expect(showButton.querySelector(".lucide-eye")).toBeTruthy();
  });

  it("passes the added problem fields and shared progress identity to persistence", async () => {
    const { addProblem } = renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Add problem" }));

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "New Problem" } });
    expect(screen.getByLabelText("Title").className).toContain("company-problem-form-input");
    expect(screen.getByLabelText("Title").className).toContain("bg-page");
    expect(screen.getByLabelText("LeetCode URL").className).toContain("company-problem-form-input");
    expect(screen.getByLabelText("LeetCode URL").className).toContain("bg-page");
    fireEvent.change(screen.getByLabelText("LeetCode URL"), {
      target: { value: "https://www.leetcode.com/problems/new-problem/description/" },
    });
    expect(
      screen
        .getByRole("combobox", { name: "Difficulty" })
        .closest(".company-problem-form-dropdown"),
    ).toBeTruthy();
    const companyDropdown = screen.getByRole("combobox", { name: "Company" });
    expect(companyDropdown.closest(".company-problem-form-dropdown")).toBeTruthy();
    expect(
      screen.getByRole("combobox", { name: "Duration" }).closest(".company-problem-form-dropdown"),
    ).toBeTruthy();
    fireEvent.click(companyDropdown);
    fireEvent.click(screen.getByRole("option", { name: "Alpha" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Add problem" })[1]);

    await waitFor(() =>
      expect(addProblem).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "New Problem",
          leetcode_url: "https://leetcode.com/problems/new-problem/",
          difficulty: "Medium",
          company: "alpha",
          duration: "all",
          progress_id: "tracker-new-problem",
        }),
      ),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
