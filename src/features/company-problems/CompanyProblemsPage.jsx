import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownWideNarrow,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Plus,
  Shuffle,
  X,
} from "lucide-react";
import AppHeader from "../../shared/components/AppHeader";
import AppLoadingFallback from "../../shared/components/AppLoadingFallback";
import Dropdown from "../../shared/components/Dropdown";
import Tooltip from "../../shared/components/Tooltip";
import {
  BuiltInDifficultyProgress,
  BuiltInProgressGauge,
  getBuiltinDifficultyStats,
} from "../problem-tracker/components/ProblemProgress";
import { ProblemRow } from "../problem-tracker/components/ProblemTree";
import ProblemNotesDialog from "../problem-tracker/components/ProblemNotesDialog";
import TrackerSearch from "../dashboard/components/TrackerSearch";
import AddCompanyProblemDialog from "./components/AddCompanyProblemDialog";
import useCompanyProblemCollection from "./hooks/useCompanyProblemCollection";
import { COMPANY_PROBLEMS_ADMIN_ID } from "./config";
import usePracticeViewState, {
  readPracticeScrollPosition,
  savePracticeScrollPosition,
} from "./hooks/usePracticeViewState";
import "../dashboard/components/TrackerControls.css";
import "./CompanyProblemsPage.css";

const PAGE_SIZE_OPTIONS = [25, 50, 100].map((pageSize) => ({
  value: String(pageSize),
  label: `${pageSize} per page`,
}));
const FILTER_OPTIONS = [
  { id: "all", label: "All" },
  { id: "done", label: "Done" },
  { id: "skipped", label: "Skipped" },
  { id: "todo", label: "To do" },
  { id: "starred", label: "Starred" },
];

const TOP_COMPANY_NAMES = [
  "Amazon",
  "Microsoft",
  "Google",
  "Meta",
  "Uber",
  "Atlassian",
  "Adobe",
  "Goldman Sachs",
  "Flipkart",
  "PhonePe",
];

function normalizeCompanyName(name) {
  return name.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
}

function getFixedTopCompanies(companies) {
  const companiesByName = new Map(
    companies.map((company) => [normalizeCompanyName(company.name), company]),
  );
  const topCompanies = TOP_COMPANY_NAMES
    .map((name) => companiesByName.get(normalizeCompanyName(name)))
    .filter(Boolean);
  const topCompanyIds = new Set(topCompanies.map((company) => company.id));
  return {
    topCompanies,
    remainingCompanies: companies.filter((company) => !topCompanyIds.has(company.id)),
  };
}

function getLeetCodeSlug(url) {
  try {
    const hostname = new URL(url).hostname.toLocaleLowerCase();
    if (!["leetcode.com", "www.leetcode.com"].includes(hostname)) return "";
    return (
      new URL(url).pathname
        .match(/^\/problems\/([^/]+)(?:\/(?:description))?\/?$/i)?.[1]
        ?.toLowerCase() || ""
    );
  } catch {
    return "";
  }
}

function getProblemKey(problem) {
  return problem.id;
}

function getPaginationItems(currentPage, pageCount) {
  if (pageCount <= 5) return Array.from({ length: pageCount }, (_, index) => index + 1);
  if (currentPage <= 3) return [1, 2, 3, "ellipsis-end", pageCount];
  if (currentPage >= pageCount - 2) {
    return [1, "ellipsis-start", pageCount - 2, pageCount - 1, pageCount];
  }
  return [
    1,
    "ellipsis-start",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "ellipsis-end",
    pageCount,
  ];
}

function addProgressId(problem, trackerSheetId, trackerProblemIdsBySlug) {
  const slug = getLeetCodeSlug(problem.leetcode_url);
  const trackerProblemId = problem.progress_id.startsWith("leetcode-")
    ? trackerProblemIdsBySlug[slug] || problem.progress_id
    : problem.progress_id;
  return {
    ...problem,
    progressId: `${trackerSheetId || "dsa"}::${trackerProblemId}`,
  };
}

function mergeProblemRecords(problems) {
  const recordsBySlug = new Map();
  for (const problem of problems) {
    const key = getLeetCodeSlug(problem.leetcode_url) || problem.id;
    const existing = recordsBySlug.get(key);
    if (!existing) {
      recordsBySlug.set(key, problem);
      continue;
    }

    const companies = { ...existing.companies };
    for (const [companyId, durations] of Object.entries(problem.companies)) {
      companies[companyId] = { ...companies[companyId], ...durations };
    }
    recordsBySlug.set(key, {
      ...existing,
      is_custom: existing.is_custom || problem.is_custom,
      companies,
    });
  }
  return [...recordsBySlug.values()];
}

function getAllDurationProblems(database, customProblems) {
  return mergeProblemRecords([...database.problems, ...customProblems]).filter(
    (problem) =>
      problem.is_custom || Object.values(problem.companies).some((durations) => durations.all),
  );
}

function getProblemForSelection(problem, database, companyFilter, durationFilter) {
  const matchingCompanies = Object.entries(problem.companies)
    .filter(([companyId]) => companyFilter === "all" || companyId === companyFilter)
    .map(([companyId, durations]) => ({
      company: database.companyById.get(companyId),
      metrics: durations[durationFilter],
    }))
    .filter((entry) => entry.company && entry.metrics);
  if (!matchingCompanies.length) return null;

  const mostFrequent = matchingCompanies.reduce((highest, current) =>
    current.metrics.frequency > highest.metrics.frequency ? current : highest,
  );
  const companyName =
    companyFilter === "all"
      ? matchingCompanies
          .map(({ company }) => company.name)
          .sort((first, second) => first.localeCompare(second))
      : matchingCompanies[0].company.name;
  const companyNames = Array.isArray(companyName) ? companyName : [companyName];

  return {
    ...problem,
    company: companyFilter,
    company_name: companyNames.join(", "),
    company_names: companyNames,
    frequency: mostFrequent.metrics.frequency,
  };
}

function CompanyFilter({ label, icon, className, value, onChange, disabled, options }) {
  return (
    <Dropdown
      ariaLabel={label}
      className={`company-problems-filter ${className}`}
      disabled={disabled}
      icon={icon}
      onChange={onChange}
      options={options}
      value={value}
    />
  );
}

function CompanyPicker({ collection, customProblems, value, onChange, onShowFullList }) {
  const [open, setOpen] = useState(false);
  const pickerRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsidePointer = (event) => {
      if (!pickerRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const rankedCompanies = useMemo(() => {
    const counts = new Map();
    const frequencies = new Map();
    for (const problem of mergeProblemRecords([...collection.problems, ...customProblems])) {
      for (const [companyId, durations] of Object.entries(problem.companies)) {
        counts.set(companyId, (counts.get(companyId) || 0) + 1);
        const frequency = durations.all?.frequency;
        if (Number.isFinite(frequency)) {
          frequencies.set(companyId, (frequencies.get(companyId) || 0) + frequency);
        }
      }
    }
    return collection.companies
      .map((company) => ({
        ...company,
        problemCount: counts.get(company.id) || 0,
        totalFrequency: frequencies.get(company.id) || 0,
      }))
      .sort(
        (first, second) =>
          second.problemCount - first.problemCount ||
          second.totalFrequency - first.totalFrequency ||
          first.name.localeCompare(second.name),
      );
  }, [collection, customProblems]);

  const selectedCompany =
    value === "all" ? null : collection.companies.find((company) => company.id === value);
  const fixedTopCompanies = getFixedTopCompanies(collection.companies);
  const topCompanyIds = new Set(fixedTopCompanies.topCompanies.map((company) => company.id));
  const topCompanies = [
    ...fixedTopCompanies.topCompanies,
    ...rankedCompanies
      .filter((company) => !topCompanyIds.has(company.id))
      .slice(0, Math.max(0, 10 - fixedTopCompanies.topCompanies.length)),
  ];

  const chooseCompany = (companyId) => {
    onChange(companyId);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="custom-dropdown company-problems-filter company-problems-filter-company" ref={pickerRef}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        className="custom-dropdown-trigger"
        aria-label="Filter by company"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <Building2 className="custom-dropdown-leading-icon" size={15} aria-hidden="true" />
        <span className="custom-dropdown-value">
          {selectedCompany?.name || "All companies"}
        </span>
        <ChevronRight
          className={open ? "company-picker-chevron company-picker-chevron-open" : "company-picker-chevron"}
          size={15}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          className="custom-dropdown-menu company-picker-menu"
          role="listbox"
          aria-label="Filter by company"
        >
          <button
            type="button"
            role="option"
            className={`custom-dropdown-option company-picker-all-option${value === "all" ? " active" : ""}`}
            aria-selected={value === "all"}
            onClick={() => chooseCompany("all")}
          >
            All companies
          </button>
          {topCompanies.map((company) => (
            <button
              key={company.id}
              type="button"
              role="option"
              className={`custom-dropdown-option${value === company.id ? " active" : ""}`}
              aria-selected={value === company.id}
              onClick={() => chooseCompany(company.id)}
            >
              {company.name}
            </button>
          ))}
          {collection.companies.length > topCompanies.length && (
            <button
              type="button"
              className="company-picker-full-list"
              onClick={() => {
                setOpen(false);
                onShowFullList();
              }}
            >
              Show full list
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function CompanyDirectory({
  collection,
  customProblems,
  value,
  onChange,
  onBack,
}) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("top");

  const rankedCompanies = useMemo(() => {
    const counts = new Map();
    const frequencies = new Map();
    for (const problem of mergeProblemRecords([...collection.problems, ...customProblems])) {
      for (const [companyId, durations] of Object.entries(problem.companies)) {
        counts.set(companyId, (counts.get(companyId) || 0) + 1);
        const frequency = durations.all?.frequency;
        if (Number.isFinite(frequency)) {
          frequencies.set(companyId, (frequencies.get(companyId) || 0) + frequency);
        }
      }
    }
    return collection.companies
      .map((company) => ({
        ...company,
        problemCount: counts.get(company.id) || 0,
        totalFrequency: frequencies.get(company.id) || 0,
      }));
  }, [collection, customProblems]);

  const visibleCompanies = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const filtered = rankedCompanies.filter((company) =>
      company.name.toLocaleLowerCase().includes(query),
    );
    if (sort === "alphabetical") {
      return [...filtered].sort((first, second) => first.name.localeCompare(second.name));
    }
    if (sort === "highest") {
      return [...filtered].sort(
        (first, second) =>
          second.problemCount - first.problemCount ||
          second.totalFrequency - first.totalFrequency ||
          first.name.localeCompare(second.name),
      );
    }
    if (sort === "lowest") {
      return [...filtered].sort(
        (first, second) =>
          first.problemCount - second.problemCount ||
          first.totalFrequency - second.totalFrequency ||
          first.name.localeCompare(second.name),
      );
    }
    const dynamicRanked = [...filtered].sort(
      (first, second) =>
        second.problemCount - first.problemCount ||
        second.totalFrequency - first.totalFrequency ||
        first.name.localeCompare(second.name),
    );
    const fixedTop = getFixedTopCompanies(filtered);
    const topIds = new Set(fixedTop.topCompanies.map((company) => company.id));
    return [
      ...fixedTop.topCompanies,
      ...dynamicRanked.filter((company) => !topIds.has(company.id)),
    ];
  }, [rankedCompanies, search, sort]);

  return (
    <section className="company-directory" aria-labelledby="company-directory-title">
      <div className="company-directory-head">
        <button
          type="button"
          className="company-directory-back"
          onClick={onBack}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          Back to practice
        </button>
        <div>
          <p className="company-directory-eyebrow">Company practice</p>
          <h1 id="company-directory-title">All companies</h1>
        </div>
      </div>
      <div className="company-directory-tools">
        <label className="company-directory-search">
          <span className="sr-only">Search companies</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search companies"
          />
        </label>
        <Dropdown
          ariaLabel="Sort companies"
          className="company-directory-sort"
          onChange={setSort}
          options={[
            { value: "top", label: "Top 10" },
            { value: "alphabetical", label: "Alphabetical" },
            { value: "highest", label: "Highest questions" },
            { value: "lowest", label: "Lowest questions" },
          ]}
          value={sort}
        />
      </div>
      <div className="company-directory-grid">
        {visibleCompanies.map((company, index) => (
          <button
            key={company.id}
            type="button"
            className={`company-directory-card${value === company.id ? " active" : ""}`}
            onClick={() => {
              onChange(company.id);
              onBack();
            }}
          >
            <span className="company-directory-card-icon">
              <Building2 size={20} aria-hidden="true" />
            </span>
            <span className="company-directory-card-copy">
              <strong>{company.name}</strong>
              <small>
                {company.problemCount.toLocaleString()}{" "}
                {company.problemCount === 1 ? "problem" : "problems"}
              </small>
            </span>
            {sort === "top" && index < 10 && (
              <span className="company-directory-rank">#{index + 1}</span>
            )}
          </button>
        ))}
      </div>
      {!visibleCompanies.length && (
        <p className="company-directory-empty">No companies match your search.</p>
      )}
    </section>
  );
}

function ProgressSummary({ done, skipped, total, difficultyStats }) {
  return (
    <aside className="tracker-side company-problems-progress">
      <section className="tracker-sheet-progress surface-card relative rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-medium uppercase tracking-wide text-muted leading-5">
            Practice progress
          </h2>
          <span className="ml-2 h-5 w-5 shrink-0" aria-hidden="true" />
        </div>
        <div className="flex h-[148px] w-full gap-2">
          <BuiltInProgressGauge
            done={done}
            total={total}
            skipped={skipped}
            difficultyStats={difficultyStats}
          />
          <BuiltInDifficultyProgress stats={difficultyStats} />
        </div>
      </section>
    </aside>
  );
}

export default function CompanyProblemsPage({
  headerProps,
  theme,
  userId,
  getState,
  onToggle,
  onSkip,
  trackerSheetId,
  trackerProblemIdsBySlug = {},
  progressReady = true,
  starred,
  notes,
  onStar,
  onOpenNotes,
  notesProblemId,
  closeNotes,
  saveNote,
}) {
  const {
    key: practiceViewKey,
    ready: practiceViewReady,
    state: viewState,
    update: updateViewState,
  } = usePracticeViewState(userId);
  const { collection, customProblems, loading, saving, error, setError, addProblem } =
    useCompanyProblemCollection(userId);
  const canAddCompanyProblems = userId === COMPANY_PROBLEMS_ADMIN_ID;
  const {
    companyFilter,
    durationFilter,
    sortOrder,
    activeFilter,
    hideSkipped,
    search,
    pageSize,
    currentPage,
    randomProblemId,
  } = viewState;
  const setCompanyFilter = (value) => updateViewState({ companyFilter: value });
  const setDurationFilter = (value) => updateViewState({ durationFilter: value });
  const setSortOrder = (value) => updateViewState({ sortOrder: value });
  const setActiveFilter = (value) => updateViewState({ activeFilter: value });
  const setHideSkipped = (value) => updateViewState({ hideSkipped: value });
  const setSearch = (value) => updateViewState({ search: value });
  const setPageSize = (value) => updateViewState({ pageSize: Number(value) });
  const setCurrentPage = useCallback(
    (value) => updateViewState({ currentPage: value }, { resetPage: false }),
    [updateViewState],
  );
  const setRandomProblemId = (value) =>
    updateViewState({ randomProblemId: value }, { resetPage: false });
  const deferredSearch = useDeferredValue(search);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showCompanyDirectory, setShowCompanyDirectory] = useState(false);
  const [formError, setFormError] = useState("");
  const restoredScrollKey = useRef("");

  useEffect(() => {
    document.title = "Practice | Momentum";
  }, []);

  useEffect(() => {
    if (!collection || !practiceViewReady) return;
    const validCompany =
      companyFilter === "all" ||
      collection.companies.some((company) => company.id === companyFilter);
    const validDuration = collection.durations.some((duration) => duration.id === durationFilter);
    if (!validCompany || !validDuration) {
      updateViewState({
        companyFilter: validCompany ? companyFilter : "all",
        durationFilter: validDuration ? durationFilter : "all",
      });
    }
  }, [collection, companyFilter, durationFilter, practiceViewReady, updateViewState]);

  useEffect(() => {
    if (
      !practiceViewReady ||
      !collection ||
      loading ||
      restoredScrollKey.current === practiceViewKey
    ) {
      return undefined;
    }
    restoredScrollKey.current = practiceViewKey;
    const scrollY = readPracticeScrollPosition(userId);
    if (scrollY <= 0) return undefined;
    const frame = window.requestAnimationFrame(() => window.scrollTo(0, scrollY));
    return () => window.cancelAnimationFrame(frame);
  }, [collection, loading, practiceViewKey, practiceViewReady, userId]);

  useEffect(() => {
    let saveTimer;
    const saveNow = () => {
      window.clearTimeout(saveTimer);
      savePracticeScrollPosition(userId, window.scrollY);
    };
    const saveAfterScroll = () => {
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        savePracticeScrollPosition(userId, window.scrollY);
      }, 150);
    };

    window.addEventListener("scroll", saveAfterScroll, { passive: true });
    window.addEventListener("pagehide", saveNow);
    return () => {
      window.removeEventListener("scroll", saveAfterScroll);
      window.removeEventListener("pagehide", saveNow);
      saveNow();
    };
  }, [userId]);

  const problemsForProgress = useMemo(
    () =>
      collection
        ? getAllDurationProblems(collection, customProblems).map((problem) =>
            addProgressId(problem, trackerSheetId, trackerProblemIdsBySlug),
          )
        : [],
    [collection, customProblems, trackerProblemIdsBySlug, trackerSheetId],
  );
  const totals = useMemo(
    () =>
      problemsForProgress.reduce(
        (counts, problem) => {
          const state = getState(problem.progressId);
          if (state === "done") counts.done += 1;
          else if (state === "skipped") counts.skipped += 1;
          return counts;
        },
        { done: 0, skipped: 0 },
      ),
    [getState, problemsForProgress],
  );
  const difficultyStats = useMemo(
    () =>
      getBuiltinDifficultyStats(
        problemsForProgress.map((problem) => ({ ...problem, id: problem.progressId })),
        getState,
      ),
    [getState, problemsForProgress],
  );

  const filteredProblems = useMemo(() => {
    if (!collection) return [];
    const query = deferredSearch.trim().toLocaleLowerCase();
    const database = {
      ...collection,
      companyById: new Map(collection.companies.map((company) => [company.id, company])),
    };
    const matching = mergeProblemRecords(collection.problems.concat(customProblems))
      .map((problem) => getProblemForSelection(problem, database, companyFilter, durationFilter))
      .filter(Boolean)
      .map((problem) => addProgressId(problem, trackerSheetId, trackerProblemIdsBySlug))
      .filter((problem) => {
        if (
          query &&
          !`${problem.title} ${problem.company_name}`.toLocaleLowerCase().includes(query)
        ) {
          return false;
        }
        const state = getState(problem.progressId);
        if (hideSkipped && state === "skipped") return false;
        if (activeFilter === "starred" && !starred?.has(problem.progressId)) return false;
        if (activeFilter !== "all" && activeFilter !== "starred" && state !== activeFilter) return false;
        return true;
      });
    const unique = [
      ...new Map(matching.map((problem) => [getProblemKey(problem), problem])).values(),
    ];
    unique.sort(
      (first, second) =>
        (sortOrder === "frequency-asc"
          ? first.frequency - second.frequency
          : second.frequency - first.frequency) || first.title.localeCompare(second.title),
    );
    return unique;
  }, [
    activeFilter,
    collection,
    companyFilter,
    customProblems,
    durationFilter,
    getState,
    hideSkipped,
    deferredSearch,
    sortOrder,
    starred,
    trackerProblemIdsBySlug,
    trackerSheetId,
  ]);

  const randomProblem = filteredProblems.find(
    (problem) => getProblemKey(problem) === randomProblemId,
  );
  const pageCount = Math.max(1, Math.ceil(filteredProblems.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageProblems = filteredProblems.slice((safePage - 1) * pageSize, safePage * pageSize);
  const displayedProblems = randomProblem ? [randomProblem] : pageProblems;
  const notesProblem = filteredProblems.find(
    (problem) => problem.progressId === notesProblemId,
  );

  const suggestRandomProblem = () => {
    if (!filteredProblems.length) return;
    const candidates =
      randomProblem && filteredProblems.length > 1
        ? filteredProblems.filter((problem) => getProblemKey(problem) !== randomProblemId)
        : filteredProblems;
    const selected = candidates[Math.floor(Math.random() * candidates.length)];
    setRandomProblemId(getProblemKey(selected));
  };

  useEffect(() => {
    if (currentPage > pageCount) setCurrentPage(pageCount);
  }, [currentPage, pageCount, setCurrentPage]);

  const handleAddProblem = async (problem) => {
    if (!canAddCompanyProblems) {
      setFormError("Only the company problems administrator can add shared problems.");
      return null;
    }

    const slug = getLeetCodeSlug(problem.leetcode_url);
    const exists =
      collection?.problems.some(
        (current) =>
          getLeetCodeSlug(current.leetcode_url) === slug && current.companies[problem.company],
      ) ||
      customProblems.some(
        (current) =>
          getLeetCodeSlug(current.leetcode_url) === slug && current.companies[problem.company],
      );
    if (exists) {
      setFormError("This problem is already in that company's collection.");
      return null;
    }

    const matchingProblem = collection?.problems.find(
      (current) => getLeetCodeSlug(current.leetcode_url) === slug,
    );
    const progressId =
      matchingProblem?.progress_id || trackerProblemIdsBySlug[slug] || `leetcode-${slug}`;
    const added = await addProblem({ ...problem, progress_id: progressId });
    if (added) {
      setFormError("");
      setError("");
      setActiveFilter("all");
      setHideSkipped(false);
      setCompanyFilter(problem.company);
      setDurationFilter(problem.duration);
      setSearch("");
    }
    return added;
  };

  return (
    <>
      <div
        className="dashboard-shell tracker-dashboard-shell company-problems-shell min-h-screen bg-page text-text font-sans transition-colors duration-300"
        data-theme={theme === "light" ? "light" : undefined}
      >
        <AppHeader active="company-problems" {...headerProps} />
        <main className="dashboard-main app-page min-h-0">
          <section className="dashboard-content min-w-0">
            {showCompanyDirectory && collection ? (
              <CompanyDirectory
                collection={collection}
                customProblems={customProblems}
                value={companyFilter}
                onChange={setCompanyFilter}
                onBack={() => setShowCompanyDirectory(false)}
              />
            ) : (
              <>
                {collection && (
                  <div className="page-head company-problems-head">
                    <div className="company-problems-selectors">
                      <CompanyPicker
                        collection={collection}
                        customProblems={customProblems}
                        value={companyFilter}
                        onChange={setCompanyFilter}
                        onShowFullList={() => setShowCompanyDirectory(true)}
                      />
                      <CompanyFilter
                        label="Filter by duration"
                        icon={CalendarDays}
                        className="company-problems-filter-duration"
                        value={durationFilter}
                        onChange={setDurationFilter}
                        options={collection.durations.map((duration) => ({
                          value: duration.id,
                          label: duration.id === "all" ? "Any time" : duration.label,
                        }))}
                      />
                      <CompanyFilter
                        label="Sort by frequency"
                        icon={ArrowDownWideNarrow}
                        className="company-problems-filter-sort"
                        value={sortOrder}
                        onChange={setSortOrder}
                        options={[
                          { value: "frequency-desc", label: "Most frequent" },
                          { value: "frequency-asc", label: "Least frequent" },
                        ]}
                      />
                    </div>
                    <TrackerSearch
                      value={search}
                      onChange={setSearch}
                      ariaLabel="Search practice problems"
                    />
                  </div>
                )}
            {error && (
              <p role="alert" className="mb-4 rounded-lg border border-danger bg-panel p-3 text-sm">
                {error}
              </p>
            )}
              
            {!collection && !error && (
              <div className="py-8">
                <AppLoadingFallback fullScreen={false} />
              </div>
            )}
            {collection && (
              <>
                {loading && (
                  <p role="status" className="mb-3 text-sm text-muted">
                    Syncing company problem collections...
                  </p>
                )}
                <div className="tracker-controls">
                  <div className="tracker-filter-set">
                    <div className="tracker-filter-group" role="group" aria-label="Filter problems">
                      {FILTER_OPTIONS.map(({ id, label }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setActiveFilter(id)}
                          aria-pressed={activeFilter === id}
                          className={`tracker-filter-chip px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                            activeFilter === id
                              ? "tracker-filter-chip-active"
                              : "tracker-filter-chip-inactive"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setHideSkipped((hidden) => !hidden)}
                        aria-pressed={hideSkipped}
                        aria-label={hideSkipped ? "Show skipped problems" : "Hide skipped problems"}
                        className={`tracker-filter-chip tracker-skip-toggle px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                          hideSkipped
                            ? "tracker-filter-chip-active"
                            : "tracker-filter-chip-inactive"
                        }`}
                      >
                        {hideSkipped ? (
                          <Eye size={14} aria-hidden="true" />
                        ) : (
                          <EyeOff size={14} aria-hidden="true" />
                        )}
                        <span>{hideSkipped ? "Show skip" : "Hide skip"}</span>
                      </button>
                    </div>
                  </div>
                  <span className="tracker-controls-spacer" aria-hidden="true" />
                  <div
                    className="tracker-bulk-actions flex items-center gap-2 text-xs text-muted"
                  >
                    <div className="relative inline-flex h-8 w-8 flex-shrink-0 items-center justify-center">
                      <Tooltip label="Pick random" portal>
                        <button
                          type="button"
                          onClick={suggestRandomProblem}
                          disabled={loading || !filteredProblems.length}
                          aria-label="Pick random"
                          aria-pressed={Boolean(randomProblem)}
                          className={`grid h-8 w-8 place-items-center rounded-lg transition-colors hover:bg-rowHover hover:text-text disabled:cursor-not-allowed disabled:opacity-40 ${
                            randomProblem ? "bg-rowHover text-accent" : ""
                          }`}
                        >
                          <Shuffle size={16} aria-hidden="true" />
                        </button>
                      </Tooltip>
                      {randomProblem && (
                        <span className="absolute -right-1 -top-1.5">
                          <Tooltip label="Clear pick random" portal>
                            <button
                              type="button"
                              onClick={() => setRandomProblemId(null)}
                              aria-label="Clear pick random"
                              className="grid h-3.5 w-3.5 place-items-center rounded-full border border-[var(--border)] bg-rowHover text-muted transition-colors hover:text-text"
                            >
                              <X size={9} aria-hidden="true" />
                            </button>
                          </Tooltip>
                        </span>
                      )}
                    </div>
                    {canAddCompanyProblems && (
                      <Tooltip label="Add problem" portal>
                        <button
                          type="button"
                          onClick={() => {
                            setFormError("");
                            setError("");
                            setShowAddDialog(true);
                          }}
                          disabled={!collection || loading || saving}
                          aria-label="Add problem"
                          className="grid h-8 w-8 place-items-center rounded-lg transition-colors hover:bg-rowHover hover:text-text disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus size={16} aria-hidden="true" />
                        </button>
                      </Tooltip>
                    )}
                    <span className="company-problems-count text-sm text-muted tabular-nums">
                      {filteredProblems.length.toLocaleString()} problems
                    </span>
                  </div>
                </div>
                <div aria-live="polite">
                  {loading && !collection ? (
                    <p className="py-6 text-center text-sm text-muted">
                      Loading practice problems…
                    </p>
                  ) : displayedProblems.length ? (
                    <>
                      {displayedProblems.map((problem) => {
                        const state = getState(problem.progressId);
                        return (
                          <div
                            key={getProblemKey(problem)}
                            className="surface-card mb-2 overflow-hidden rounded-xl border border-subtle bg-panel px-2"
                          >
                            <ProblemRow
                              prob={{
                                ...problem,
                                id: problem.progressId,
                                links: [
                                  problem.article_url && {
                                    type: "article",
                                    url: problem.article_url,
                                  },
                                  { type: "leetcode", url: problem.leetcode_url },
                                  problem.youtube_url && {
                                    type: "youtube",
                                    url: problem.youtube_url,
                                  },
                                  problem.practice_url && {
                                    type: "practice",
                                    url: problem.practice_url,
                                  },
                                ].filter(Boolean),
                              }}
                              state={state}
                              onToggle={onToggle}
                              onSkip={onSkip}
                              onStar={onStar}
                              onOpenNotes={onOpenNotes}
                              isStarred={starred?.has(problem.progressId)}
                              hasNotes={Boolean(notes?.[problem.progressId]?.trim())}
                              showBuiltinMetadata
                              showCompanyMetadata
                              reserveLeetCodeColumn
                              disabled={!progressReady}
                            />
                          </div>
                        );
                      })}
                    </>
                  ) : (
                    <p className="py-10 text-center text-sm text-muted">
                      No problems match your current filters.
                    </p>
                  )}
                </div>
                {!loading && !randomProblem && filteredProblems.length > 0 && (
                  <div className="company-problems-pagination">
                    <Dropdown
                      ariaLabel="Problems per page"
                      className="company-problems-page-size"
                      onChange={(value) => setPageSize(Number(value))}
                      options={PAGE_SIZE_OPTIONS}
                      value={String(pageSize)}
                    />
                    <nav
                      className="company-problems-pagination-nav"
                      aria-label="Problem list pagination"
                    >
                      <button
                        type="button"
                        className="company-problems-page-button text-muted hover:bg-rowHover hover:text-text disabled:cursor-not-allowed disabled:opacity-40"
                        onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                        disabled={safePage === 1}
                        aria-label="Previous page"
                      >
                        <ChevronLeft size={16} aria-hidden="true" />
                      </button>
                      {getPaginationItems(safePage, pageCount).map((item) =>
                        typeof item === "number" ? (
                          <button
                            key={item}
                            type="button"
                            className={`company-problems-page-button ${
                              item === safePage
                                ? "bg-rowHover text-text"
                                : "text-muted hover:bg-rowHover hover:text-text"
                            }`}
                            onClick={() => setCurrentPage(item)}
                            aria-current={item === safePage ? "page" : undefined}
                            aria-label={`Go to page ${item}`}
                          >
                            {item}
                          </button>
                        ) : (
                          <span
                            key={item}
                            className="company-problems-page-ellipsis"
                            aria-hidden="true"
                          >
                            …
                          </span>
                        ),
                      )}
                      <button
                        type="button"
                        className="company-problems-page-button text-muted hover:bg-rowHover hover:text-text disabled:cursor-not-allowed disabled:opacity-40"
                        onClick={() => setCurrentPage((page) => Math.min(pageCount, page + 1))}
                        disabled={safePage === pageCount}
                        aria-label="Next page"
                      >
                        <ChevronRight size={16} aria-hidden="true" />
                      </button>
                    </nav>
                  </div>
                )}
              </>
            )}
              </>
            )}
          </section>
          {collection && !showCompanyDirectory && (
            <ProgressSummary
              done={totals.done}
              skipped={totals.skipped}
              total={problemsForProgress.length}
              difficultyStats={difficultyStats}
            />
          )}
        </main>
      </div>
      {notesProblem && (
        <ProblemNotesDialog
          problem={{ id: notesProblem.progressId, title: notesProblem.title }}
          value={notes?.[notesProblem.progressId] || ""}
          onSave={(id, value) => {
            saveNote(id, value);
            closeNotes();
          }}
          onClose={closeNotes}
        />
      )}
      {showAddDialog && canAddCompanyProblems && collection && (
        <AddCompanyProblemDialog
          companies={collection.companies}
          durations={collection.durations}
          initialCompany={companyFilter === "all" ? "" : companyFilter}
          initialDuration={durationFilter}
          saving={saving}
          error={formError || error}
          onClose={() => {
            if (!saving) setShowAddDialog(false);
          }}
          onSubmit={handleAddProblem}
        />
      )}
    </>
  );
}
