import { useMemo, useState } from "react";
import { Settings } from "lucide-react";
import AppHeader from "../../../shared/components/AppHeader";
import { getLocalDateKey } from "../../../shared/utils/date";
import ProfilePage from "./ProfilePage";

function shiftDate(dateKey, days) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day + days);
  return getLocalDateKey(date);
}

function getGuestActivity(completedOn) {
  return Object.values(completedOn).reduce((activity, date) => {
    if (date) activity[date] = (activity[date] || 0) + 1;
    return activity;
  }, {});
}

function countCurrentStreak(activity, today) {
  const dates = new Set(Object.keys(activity).filter((date) => activity[date] > 0));
  const cursor = new Date(`${today}T00:00:00`);
  if (!dates.has(today)) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (dates.has(getLocalDateKey(cursor))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

function countLongestStreak(activity) {
  let longest = 0;
  let current = 0;
  let previous = null;
  const dates = Object.keys(activity)
    .filter((date) => activity[date] > 0)
    .sort();
  dates.forEach((date) => {
    current = previous && shiftDate(previous, 1) === date ? current + 1 : 1;
    previous = date;
    longest = Math.max(longest, current);
  });
  return longest;
}

function NavigationAccountActions({ onSignIn, onSignUp }) {
  return (
    <section className="profile-sheet-progress surface-card rounded-2xl border border-subtle bg-panel p-6">
      <header className="profile-progress-heading">
        <h2 className="text-lg font-semibold text-text">Keep your progress</h2>
      </header>
      <div>
        <p className="mt-1 text-sm text-muted">
          Create an account or sign in to keep this progress synced across your devices.
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="button"
          className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-onAccent transition-colors hover:bg-accentHover"
          onClick={onSignUp}
        >
          Create account
        </button>
        <button type="button" className="btn-secondary" onClick={onSignIn}>
          Sign in
        </button>
      </div>
    </section>
  );
}

export default function GuestProfilePage({
  headerProps,
  onSignIn,
  onSignUp,
  onRequestAccount,
  sheets = [],
  progress = {},
  completedOn = {},
  sheetError = "",
  settings = false,
}) {
  const todayDateKey = getLocalDateKey();
  const [ownHeatmapYear, setOwnHeatmapYear] = useState(null);
  const activityLog = useMemo(() => getGuestActivity(completedOn), [completedOn]);
  const profileSheetStats = useMemo(
    () =>
      sheets.map((sheet) => {
        const problems = sheet.sheet.steps.flatMap((step) =>
          step.subsections.flatMap((subsection) => subsection.problems),
        );
        return {
          id: sheet.id,
          title: sheet.title,
          total: problems.length,
          solved: problems.filter((problem) => progress[`${sheet.id}::${problem.id}`] === "done")
            .length,
          skipped: problems.filter(
            (problem) => progress[`${sheet.id}::${problem.id}`] === "skipped",
          ).length,
        };
      }),
    [progress, sheets],
  );
  const recentAccepted = useMemo(
    () =>
      sheets
        .flatMap((sheet) =>
          sheet.sheet.steps.flatMap((step) =>
            step.subsections.flatMap((subsection) =>
              subsection.problems
                .filter((problem) => progress[`${sheet.id}::${problem.id}`] === "done")
                .map((problem) => ({
                  id: `${sheet.id}::${problem.id}`,
                  title: problem.title,
                  sheetTitle: sheet.title,
                  acceptedOn: completedOn[`${sheet.id}::${problem.id}`] || todayDateKey,
                })),
            ),
          ),
        )
        .slice(0, 5),
    [completedOn, progress, sheets, todayDateKey],
  );
  const profileProblemsTotal = profileSheetStats.reduce((total, sheet) => total + sheet.total, 0);
  const profileProblemsSolved = profileSheetStats.reduce((total, sheet) => total + sheet.solved, 0);
  const yearlyActiveDays = Object.keys(activityLog).filter(
    (date) => date.startsWith(`${new Date().getFullYear()}-`) && activityLog[date] > 0,
  ).length;

  if (settings) {
    return (
      <div className="profile-shell min-h-screen bg-page text-text font-sans transition-colors duration-300">
        <AppHeader active="profile" {...headerProps} />
        <main className="app-page">
          <div className="app-page-narrow">
            <section className="surface-card rounded-2xl border border-subtle bg-panel p-6 md:p-8">
              <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-rowHover text-accent">
                <Settings size={22} />
              </div>
              <h1 className="page-title">Your profile settings</h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
                Sign in to edit your profile and manage your account settings.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-onAccent transition-colors hover:bg-accentHover"
                  onClick={onSignUp}
                >
                  Create account
                </button>
                <button type="button" className="btn-secondary" onClick={onSignIn}>
                  Sign in
                </button>
              </div>
            </section>
          </div>
        </main>
      </div>
    );
  }

  return (
    <ProfilePage
      context={{
        activityLog,
        askConfirmation: async () => {
          onRequestAccount("reset your progress");
          return false;
        },
        authError: "",
        availableSheets: sheets,
        backupAction: "",
        dailyStreak: countCurrentStreak(activityLog, todayDateKey),
        exportProgress: () => onRequestAccount("export your progress"),
        headerProps,
        importFileInput: { current: null },
        importProgress: () => onRequestAccount("import your progress"),
        importSheetId: { current: null },
        longestStreak: countLongestStreak(activityLog),
        navigationPreferences: {},
        navigateTo: headerProps.onNavigate,
        openProfileSettings: () => onRequestAccount("edit your profile"),
        ownHeatmapYear,
        profileProblemsSolved,
        profileProblemsTotal,
        profileSheetStats,
        progressError: sheetError,
        publicProfileReturnPath: { current: "/" },
        recentAccepted,
        reset: () => onRequestAccount("reset your progress"),
        restoreBuiltinSheet: () => onRequestAccount("restore a built-in sheet"),
        restoringBuiltinSheetId: null,
        customSheetsLoading: false,
        progressLoading: false,
        setBackupAction: (action) =>
          onRequestAccount(
            action === "restore"
              ? "restore a built-in sheet"
              : action === "import"
                ? "import your progress"
                : "export your progress",
          ),
        setOwnHeatmapYear,
        showNavigationPreferences: false,
        showNotice: () => {},
        todayDateKey,
        user: {},
        userName: "Guest",
        userUsername: "",
        yearlyActiveDays,
        guestAccountActions: (
          <NavigationAccountActions onSignIn={onSignIn} onSignUp={onSignUp} />
        ),
      }}
    />
  );
}
