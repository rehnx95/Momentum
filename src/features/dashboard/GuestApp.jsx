import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import AppLoadingFallback from "../../shared/components/AppLoadingFallback";
import usePublicProfile from "../people/hooks/usePublicProfile";
import CompanyProblemsPage from "../company-problems/CompanyProblemsPage";
import { getTrackerProblemIdsBySlug } from "../company-problems/utils/trackerProblemIds";
import PeopleSearchPage from "../people/PeopleSearchPage";
import PublicProfilePage from "../people/PublicProfilePage";
import useProblemTree from "../problem-tracker/hooks/useProblemTree";
import { getBuiltInSheetOptions, loadBuiltInSheet } from "../sheets/data/bootstrapBuiltInSheets";
import { countSheetProblems } from "../sheets/utils/parseSheet";
import { getLocalDateKey } from "../../shared/utils/date";
import TrackerDashboard from "./TrackerDashboard";
import AccountRequiredDialog from "./components/AccountRequiredDialog";
import GuestActivityLog from "./components/GuestActivityLog";
import useAuthenticatedNavigation from "./hooks/useAuthenticatedNavigation";
import "../../styles/dashboard.css";
import "../../styles/tracker-layout.css";
import "../../styles/responsive/dashboard.css";
import "../../styles/responsive/tracker.css";

const EMPTY_DATA = { steps: [] };
const GUEST_COMPLETED_ON_KEY = "momentum:guest:completed-on";
const GuestProfilePage = lazy(() => import("../profile/pages/GuestProfilePage"));
const GUEST_PROGRESS_KEY = "momentum:guest:progress";
const GUEST_SHEET_KEY = "momentum:guest:selected-sheet";

function readGuestProgress() {
  try {
    const stored = JSON.parse(localStorage.getItem(GUEST_PROGRESS_KEY) || "{}");
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  } catch (error) {
    console.warn("Could not read guest progress from this browser:", error);
    return {};
  }
}

function readGuestSheetId() {
  try {
    return localStorage.getItem(GUEST_SHEET_KEY) || "dsa";
  } catch (error) {
    console.warn("Could not read the selected guest sheet:", error);
    return "dsa";
  }
}

function readGuestCompletionDates() {
  try {
    const stored = JSON.parse(localStorage.getItem(GUEST_COMPLETED_ON_KEY) || "{}");
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  } catch (error) {
    console.warn("Could not read guest completion dates from this browser:", error);
    return {};
  }
}

function namespaceSheetData(sheet) {
  if (!sheet) return EMPTY_DATA;
  return {
    steps: sheet.sheet.steps.map((step) => ({
      ...step,
      id: `${sheet.id}::${step.id}`,
      subsections: step.subsections.map((subsection) => ({
        ...subsection,
        id: `${sheet.id}::${subsection.id}`,
        problems: subsection.problems.map((problem) => ({
          ...problem,
          id: `${sheet.id}::${problem.id}`,
        })),
      })),
    })),
  };
}

function makeGuestSheet({ id, title, sheet }) {
  return {
    id,
    title,
    builtinTemplateId: id,
    sourceName: `builtin:${id}`,
    sheet,
    problemCount: countSheetProblems(sheet),
  };
}

export default function GuestApp({ onAuthenticate }) {
  const [accountPrompt, setAccountPrompt] = useState("");
  const [sheets, setSheets] = useState([]);
  const [sheetLoading, setSheetLoading] = useState(true);
  const [sheetError, setSheetError] = useState("");
  const [selectedSheetId, setSelectedSheetIdState] = useState(readGuestSheetId);
  const [guestProgress, setGuestProgress] = useState(readGuestProgress);
  const guestProgressRef = useRef(guestProgress);
  const [guestCompletedOn, setGuestCompletedOn] = useState(readGuestCompletionDates);
  const guestCompletedOnRef = useRef(guestCompletedOn);
  const [guestProgressError, setGuestProgressError] = useState("");
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("theme") || "dark";
    } catch {
      return "dark";
    }
  });
  const {
    dailyLogPage,
    companyProblemsPage,
    navigateTo,
    openPublicProfile: navigateToPublicProfile,
    publicProfileReturnPath,
    returnFromPublicProfile,
    selectedPublicUsername,
    showProfile,
    showSettings,
    peopleSearchPage,
  } = useAuthenticatedNavigation("/");
  const needsSheetData =
    !dailyLogPage &&
    !companyProblemsPage &&
    !peopleSearchPage &&
    !selectedPublicUsername &&
    !showProfile;

  const requestAccount = useCallback((action) => setAccountPrompt(action), []);
  const closeAccountPrompt = useCallback(() => setAccountPrompt(""), []);
  const handleAuthenticate = useCallback(
    (mode) => {
      closeAccountPrompt();
      onAuthenticate(mode);
    },
    [closeAccountPrompt, onAuthenticate],
  );
  const setSelectedSheetId = useCallback((id) => {
    setSelectedSheetIdState(id);
    try {
      localStorage.setItem(GUEST_SHEET_KEY, id);
    } catch (error) {
      console.error("Could not save the selected guest sheet:", error);
      setSheetError("Could not remember your selected sheet in this browser.");
    }
  }, []);
  const updateGuestProgress = useCallback((id, state) => {
    if (!["done", "skipped", "todo"].includes(state)) return;
    const next = { ...guestProgressRef.current };
    const previousState = next[id] || "todo";
    if (state === "todo") delete next[id];
    else next[id] = state;
    guestProgressRef.current = next;
    setGuestProgress(next);
    try {
      localStorage.setItem(GUEST_PROGRESS_KEY, JSON.stringify(next));
      setGuestProgressError("");
    } catch (error) {
      console.error("Could not save guest progress in this browser:", error);
      setGuestProgressError("Could not save your guest progress in this browser.");
    }
    if (state !== "done" && previousState === "done") {
      const nextCompletedOn = { ...guestCompletedOnRef.current };
      delete nextCompletedOn[id];
      guestCompletedOnRef.current = nextCompletedOn;
      setGuestCompletedOn(nextCompletedOn);
      try {
        localStorage.setItem(GUEST_COMPLETED_ON_KEY, JSON.stringify(nextCompletedOn));
      } catch (error) {
        console.error("Could not save guest completion dates in this browser:", error);
        setGuestProgressError("Could not save your guest activity in this browser.");
      }
    } else if (state === "done" && previousState !== "done") {
      const nextCompletedOn = {
        ...guestCompletedOnRef.current,
        [id]: getLocalDateKey(),
      };
      guestCompletedOnRef.current = nextCompletedOn;
      setGuestCompletedOn(nextCompletedOn);
      try {
        localStorage.setItem(GUEST_COMPLETED_ON_KEY, JSON.stringify(nextCompletedOn));
      } catch (error) {
        console.error("Could not save guest completion dates in this browser:", error);
        setGuestProgressError("Could not save your guest activity in this browser.");
      }
    }
  }, []);
  const getGuestProblemState = useCallback((id) => guestProgressRef.current[id] || "todo", []);
  const toggleCompanyProblem = useCallback(
    (id) => updateGuestProgress(id, getGuestProblemState(id) === "done" ? "todo" : "done"),
    [getGuestProblemState, updateGuestProgress],
  );
  const skipCompanyProblem = useCallback(
    (id) => updateGuestProgress(id, getGuestProblemState(id) === "skipped" ? "todo" : "skipped"),
    [getGuestProblemState, updateGuestProgress],
  );
  const resetGuestProgress = useCallback((ids) => {
    const next = { ...guestProgressRef.current };
    ids.forEach((id) => delete next[id]);
    guestProgressRef.current = next;
    setGuestProgress(next);
    try {
      localStorage.setItem(GUEST_PROGRESS_KEY, JSON.stringify(next));
      setGuestProgressError("");
    } catch (error) {
      console.error("Could not reset guest progress in this browser:", error);
      setGuestProgressError("Could not save your reset guest progress in this browser.");
    }
    const nextCompletedOn = { ...guestCompletedOnRef.current };
    ids.forEach((id) => delete nextCompletedOn[id]);
    guestCompletedOnRef.current = nextCompletedOn;
    setGuestCompletedOn(nextCompletedOn);
    try {
      localStorage.setItem(GUEST_COMPLETED_ON_KEY, JSON.stringify(nextCompletedOn));
    } catch (error) {
      console.error("Could not reset guest completion dates in this browser:", error);
      setGuestProgressError("Could not save your reset guest activity in this browser.");
    }
  }, []);

  useEffect(() => {
    if (sheets.length > 0) {
      setSheetLoading(false);
      return undefined;
    }

    let active = true;
    const loadSheets = async () => {
      setSheetLoading(true);
      setSheetError("");
      try {
        const options = getBuiltInSheetOptions();
        const loadedSheets = await Promise.all(
          options.map(async ({ id }) => makeGuestSheet(await loadBuiltInSheet(id))),
        );
        if (active) {
          setSheets(loadedSheets);
          setSelectedSheetId(
            loadedSheets.some((sheet) => sheet.id === selectedSheetId)
              ? selectedSheetId
              : loadedSheets[0]?.id || "",
          );
        }
      } catch (error) {
        if (!active) return;
        console.error("Failed to load built-in guest sheets:", error);
        setSheetError("Could not load the built-in sheets. Please refresh and try again.");
      } finally {
        if (active) setSheetLoading(false);
      }
    };
    void loadSheets();
    return () => {
      active = false;
    };
  }, [selectedSheetId, setSelectedSheetId, sheets.length]);

  useEffect(() => {
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // Theme is a local display preference; continue if storage is unavailable.
    }
    if (theme === "light") {
      document.documentElement.setAttribute("data-theme", "light");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [theme]);

  const selectedSheet = sheets.find((sheet) => sheet.id === selectedSheetId) || sheets[0];
  const dsaSheet = sheets.find((sheet) => sheet.id === "dsa");
  const trackerProblemIdsBySlug = useMemo(
    () => getTrackerProblemIdsBySlug(dsaSheet?.sheet),
    [dsaSheet],
  );
  const data = useMemo(() => namespaceSheetData(selectedSheet), [selectedSheet]);
  const getState = useCallback((id) => guestProgress[id] || "todo", [guestProgress]);
  const tree = useProblemTree({
    data,
    progress: guestProgress,
    getState,
    update: updateGuestProgress,
    enabled:
      !dailyLogPage &&
      !companyProblemsPage &&
      !peopleSearchPage &&
      !selectedPublicUsername &&
      !showProfile,
    randomQuestionScope: selectedSheet?.id || null,
    storagePrefix: "momentum:guest:learning",
  });
  const {
    copiedProfileLink,
    copyProfileLink,
    error: publicProfileError,
    heatmap: publicHeatmap,
    heatmapYear: publicHeatmapYear,
    loading: publicProfileLoading,
    profile: publicProfile,
    setHeatmapYear: setPublicHeatmapYear,
  } = usePublicProfile(selectedPublicUsername);

  const headerProps = {
    onNavigate: navigateTo,
    onNavigateHome: () => navigateTo("/"),
    theme,
    setTheme,
    isAuthenticated: false,
    onSignIn: () => handleAuthenticate("sign-in"),
  };
  const openPublicProfile = useCallback(
    (username) => navigateToPublicProfile(username),
    [navigateToPublicProfile],
  );
  const renderAccountPrompt = () =>
    accountPrompt && (
      <AccountRequiredDialog
        action={accountPrompt}
        onClose={closeAccountPrompt}
        onAuthenticate={handleAuthenticate}
      />
    );

  if (sheetLoading && (needsSheetData || showProfile || showSettings)) {
    return <AppLoadingFallback guest />;
  }

  if (selectedPublicUsername) {
    return (
      <>
        <PublicProfilePage
          context={{
            headerProps,
            publicHeatmap,
            publicHeatmapYear,
            publicProfileReturnPath,
            selectedPublicUsername,
            setPublicHeatmapYear,
            todayDateKey: getLocalDateKey(),
          }}
          profile={publicProfile}
          loading={publicProfileLoading}
          error={publicProfileError}
          copied={copiedProfileLink}
          onCopyLink={copyProfileLink}
          onBack={returnFromPublicProfile}
        />
        {renderAccountPrompt()}
      </>
    );
  }

  if (peopleSearchPage) {
    return (
      <>
        <PeopleSearchPage
          context={{ headerProps }}
          query=""
          onQueryChange={() => {}}
          results={[]}
          loading={false}
          error=""
          onSelectProfile={openPublicProfile}
          requiresAccount
          onRequestAccount={requestAccount}
        />
        {renderAccountPrompt()}
      </>
    );
  }

  if (dailyLogPage) {
    return (
      <>
        <GuestActivityLog headerProps={headerProps} />
        {renderAccountPrompt()}
      </>
    );
  }

  if (showProfile || showSettings) {
    return (
      <>
        <Suspense fallback={<AppLoadingFallback />}>
          <GuestProfilePage
            headerProps={headerProps}
            onSignIn={() => handleAuthenticate("sign-in")}
            onSignUp={() => handleAuthenticate("sign-up")}
            onRequestAccount={requestAccount}
            sheets={sheets}
            progress={guestProgress}
            completedOn={guestCompletedOn}
            sheetError={sheetError}
            settings={showSettings}
          />
        </Suspense>
        {renderAccountPrompt()}
      </>
    );
  }

  if (companyProblemsPage) {
    return (
      <CompanyProblemsPage
        headerProps={headerProps}
        theme={theme}
        getState={getState}
        onToggle={toggleCompanyProblem}
        onSkip={skipCompanyProblem}
        trackerProblemIdsBySlug={trackerProblemIdsBySlug}
        trackerSheetId={dsaSheet?.id || "dsa"}
      />
    );
  }

  const selectedData = selectedSheet ? data : EMPTY_DATA;
  const sheetProblems = selectedData.steps.flatMap((step) =>
    step.subsections.flatMap((subsection) => subsection.problems),
  );
  const context = {
    activeFilter: tree.activeFilter,
    closeNotes: tree.closeNotes,
    askConfirmation: async () => false,
    authError: "",
    chipActive: tree.chipActive,
    collapseAll: tree.collapseAll,
    deletingSheetId: null,
    doneCount: tree.doneCount,
    downloadSampleFormat: () => {
      const sample = "Paste your problem list here to make a custom sheet.";
      const url = URL.createObjectURL(new Blob([sample], { type: "text/plain;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "sample-sheet.txt";
      link.click();
      URL.revokeObjectURL(url);
    },
    expandAll: tree.expandAll,
    expandedSteps: tree.expandedSteps,
    expandedSubs: tree.expandedSubs,
    filteredSteps: tree.filteredSteps,
    handleRemoveSheet: () => requestAccount("manage your sheets"),
    handleSkip: tree.handleSkip,
    handleStar: tree.handleStar,
    handleToggle: tree.handleToggle,
    handleUploadSheet: () => requestAccount("upload a sheet"),
    headerProps,
    hideSkipped: tree.hideSkipped,
    notes: tree.notes,
    notesProblemId: tree.notesProblemId,
    openNotes: tree.openNotes,
    importProgress: () => requestAccount("import your progress"),
    progressError: guestProgressError,
    progressState: tree.progressState,
    randomQuestionActive: tree.randomQuestionActive,
    randomQuestionAvailable: tree.randomQuestionAvailable,
    clearRandomQuestion: tree.clearRandomQuestion,
    renderDialog: renderAccountPrompt,
    reset: resetGuestProgress,
    search: tree.search,
    selectedSheet,
    setActiveFilter: tree.setActiveFilter,
    setHideSkipped: tree.setHideSkipped,
    saveNote: tree.saveNote,
    setProgressError: setGuestProgressError,
    setSearch: tree.setSearch,
    setSelectedSheetId,
    sheetError,
    starred: tree.starred,
    sheetProblems,
    sheets,
    skippedCount: tree.skippedCount,
    theme,
    todoCount: tree.todoCount,
    totalProblems: sheetProblems.length,
    suggestRandomQuestion: tree.suggestRandomQuestion,
    toggleStep: tree.toggleStep,
    toggleSub: tree.toggleSub,
    uploadSheetInput: { current: null },
    uploadingSheet: false,
    requestAccountAction: requestAccount,
  };

  return <TrackerDashboard context={context} />;
}
