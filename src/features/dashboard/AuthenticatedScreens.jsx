import { lazy, Suspense, useEffect } from "react";
import AppHeader from "../../shared/components/AppHeader";
import AppLoadingFallback from "../../shared/components/AppLoadingFallback";
import TrackerDashboard from "./TrackerDashboard";
import CompanyProblemsPage from "../company-problems/CompanyProblemsPage";
import "../../styles/dashboard.css";
import "../../styles/tracker-layout.css";
import "../../styles/responsive/dashboard.css";
import "../../styles/responsive/tracker.css";

const PeopleSearchPage = lazy(() => import("../people/PeopleSearchPage"));
const PublicProfilePage = lazy(() => import("../people/PublicProfilePage"));
const ProfilePage = lazy(() => import("../profile/pages/ProfilePage"));
const ProfileSettings = lazy(() => import("../profile/pages/ProfileSettings"));
const DailyTracker = lazy(() => import("../daily-log/components/DailyTracker"));

export default function AuthenticatedScreens({ context }) {
  const {
    activeFilter,
    closeNotes,
    activityLog,
    askConfirmation,
    authError,
    availableSheets,
    backupAction,
    chipActive,
    collapseAll,
    copiedProfileLink,
    companyProblemsPage,
    copyPublicProfileLink,
    dailyLogPage,
    dailyStreak,
    deletingSheetId,
    doneCount,
    downloadSampleFormat,
    expandAll,
    expandedSteps,
    expandedSubs,
    exportProgress,
    filteredSteps,
    handleRemoveSheet,
    handleSkip,
    handleStar,
    handleToggle,
    handleCompanyToggle,
    handleCompanySkip,
    companyProgressReady,
    getState,
    handleUploadSheet,
    headerProps,
    hideSkipped,
    notes,
    notesProblemId,
    openNotes,
    importFileInput,
    importProgress,
    importSheetId,
    longestStreak,
    navigateTo,
    onProfileUpdated,
    openProfileSettings,
    openPublicProfile,
    ownHeatmapYear,
    peopleSearchError,
    peopleSearchLoading,
    peopleSearchPage,
    peopleSearchQuery,
    peopleSearchResults,
    navigationPreferences,
    navigationPreferencesError,
    navigationPreferencesLoading,
    navigationPreferencesSaving,
    onNavigationVisibilityChange,
    profile,
    profileProblemsSolved,
    profileProblemsTotal,
    profileSheetStats,
    progressError,
    progressState,
    publicHeatmap,
    publicHeatmapYear,
    publicProfile,
    publicProfileError,
    publicProfileLoading,
    publicProfileReturnPath,
    recentAccepted,
    renderDialog,
    randomQuestionActive,
    randomQuestionAvailable,
    clearRandomQuestion,
    reset,
    builtInSheetOptions,
    restoreBuiltinSheet,
    restoringBuiltinSheetId,
    customSheetsLoading,
    progressLoading,
    returnFromPublicProfile,
    search,
    selectedPublicUsername,
    selectedSheet,
    setActiveFilter,
    setBackupAction,
    setHideSkipped,
    saveNote,
    setOwnHeatmapYear,
    setProgressError,
    setPublicHeatmapYear,
    setSearch,
    setSelectedSheetId,
    setPeopleSearchQuery,
    sheetError,
    sheetProblems,
    starred,
    sheets,
    showNotice,
    showProfile,
    showSettings,
    skippedCount,
    theme,
    todayDateKey,
    todoCount,
    totalProblems,
    trackerProblemIdsBySlug,
    trackerSheetId,
    suggestRandomQuestion,
    toggleStep,
    toggleSub,
    uploadSheetInput,
    uploadingSheet,
    user,
    userName,
    userUsername,
    yearlyActiveDays,
  } = context;

  useEffect(() => {
    const label = peopleSearchPage
      ? "People"
      : selectedPublicUsername
        ? `@${selectedPublicUsername}`
        : showSettings
          ? "Edit profile"
          : dailyLogPage
            ? "Activity Log"
            : companyProblemsPage
              ? "Practice"
              : showProfile
                ? "Profile"
                : "Tracker";
    document.title = `${label} | Momentum`;
  }, [
    companyProblemsPage,
    dailyLogPage,
    peopleSearchPage,
    selectedPublicUsername,
    showProfile,
    showSettings,
  ]);

  if (peopleSearchPage) {
    return (
      <>
        <Suspense fallback={<AppLoadingFallback />}>
          <PeopleSearchPage
            context={{ headerProps }}
            query={peopleSearchQuery}
            onQueryChange={setPeopleSearchQuery}
            results={peopleSearchResults}
            loading={peopleSearchLoading}
            error={peopleSearchError}
            onSelectProfile={openPublicProfile}
          />
        </Suspense>
        {renderDialog()}
      </>
    );
  }

  if (selectedPublicUsername) {
    return (
      <>
        <Suspense fallback={<AppLoadingFallback />}>
          <PublicProfilePage
            context={{
              headerProps,
              publicHeatmap,
              publicHeatmapYear,
              publicProfileReturnPath,
              selectedPublicUsername,
              setPublicHeatmapYear,
              todayDateKey,
            }}
            profile={publicProfile}
            loading={publicProfileLoading}
            error={publicProfileError}
            copied={copiedProfileLink}
            onCopyLink={copyPublicProfileLink}
            onBack={returnFromPublicProfile}
          />
        </Suspense>
        {renderDialog()}
      </>
    );
  }

  if (showSettings) {
    return (
      <>
        <Suspense fallback={<AppLoadingFallback />}>
          <ProfileSettings
            userId={user.id}
            profile={profile}
            onBack={() => navigateTo("/profile")}
            onSaved={onProfileUpdated}
            header={<AppHeader active="profile" {...headerProps} />}
          />
        </Suspense>
        {renderDialog()}
      </>
    );
  }

  if (dailyLogPage) {
    return (
      <>
        <div
          className="dashboard-shell daily-log-page-shell min-h-screen bg-page text-text font-sans transition-colors duration-300"
          data-theme={theme === "dark" ? undefined : theme}
        >
          <AppHeader active="daily-log" {...headerProps} />
          <main className="app-page">
            <Suspense fallback={<AppLoadingFallback fullScreen={false} />}>
              <DailyTracker
                user={user}
                sheets={availableSheets}
                activityLog={activityLog}
                askConfirmation={askConfirmation}
              />
            </Suspense>
          </main>
        </div>
        {renderDialog()}
      </>
    );
  }

  if (companyProblemsPage) {
    return (
      <CompanyProblemsPage
        headerProps={headerProps}
        theme={theme}
        userId={user.id}
        getState={getState}
        onToggle={handleCompanyToggle}
        onSkip={handleCompanySkip}
        starred={starred}
        notes={notes}
        onStar={handleStar}
        onOpenNotes={openNotes}
        notesProblemId={notesProblemId}
        closeNotes={closeNotes}
        saveNote={saveNote}
        trackerProblemIdsBySlug={trackerProblemIdsBySlug}
        trackerSheetId={trackerSheetId}
        progressReady={companyProgressReady}
      />
    );
  }

  if (showProfile) {
    return (
      <>
        <Suspense fallback={<AppLoadingFallback />}>
          <ProfilePage
            context={{
              activityLog,
              askConfirmation,
              authError,
              availableSheets,
              backupAction,
              dailyStreak,
              exportProgress,
              headerProps,
              importFileInput,
              importProgress,
              importSheetId,
              longestStreak,
              navigationPreferences,
              navigationPreferencesError,
              navigationPreferencesLoading,
              navigationPreferencesSaving,
              navigateTo,
              onNavigationVisibilityChange,
              openProfileSettings,
              ownHeatmapYear,
              profileProblemsSolved,
              profileProblemsTotal,
              profileSheetStats,
              progressError,
              publicProfileReturnPath,
              recentAccepted,
              reset,
              builtInSheetOptions,
              restoreBuiltinSheet,
              restoringBuiltinSheetId,
              customSheetsLoading,
              progressLoading,
              setBackupAction,
              setOwnHeatmapYear,
              showNotice,
              todayDateKey,
              user,
              userName,
              userUsername,
              yearlyActiveDays,
            }}
          />
        </Suspense>
        {renderDialog()}
      </>
    );
  }

  return (
    <TrackerDashboard
      context={{
        activeFilter,
        closeNotes,
        askConfirmation,
        authError,
        chipActive,
        collapseAll,
        deletingSheetId,
        doneCount,
        downloadSampleFormat,
        expandAll,
        expandedSteps,
        expandedSubs,
        filteredSteps,
        handleRemoveSheet,
        handleSkip,
        handleStar,
        handleToggle,
        handleUploadSheet,
        headerProps,
        hideSkipped,
        notes,
        notesProblemId,
        openNotes,
        importProgress,
        progressError,
        progressState,
        renderDialog,
        randomQuestionActive,
        randomQuestionAvailable,
        clearRandomQuestion,
        reset,
        search,
        selectedSheet,
        setActiveFilter,
        setHideSkipped,
        saveNote,
        setProgressError,
        setSearch,
        setSelectedSheetId,
        sheetError,
        sheetProblems,
        starred,
        sheets,
        skippedCount,
        theme,
        todoCount,
        totalProblems,
        suggestRandomQuestion,
        toggleStep,
        toggleSub,
        uploadSheetInput,
        uploadingSheet,
      }}
    />
  );
}
