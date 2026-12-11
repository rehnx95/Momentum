import { lazy, Suspense } from "react";
import AppHeader from "../../../shared/components/AppHeader";
import AppLoadingFallback from "../../../shared/components/AppLoadingFallback";
import { getBuiltInSheetOptions } from "../../sheets/data/bootstrapBuiltInSheets";

const DailyTracker = lazy(() => import("../../daily-log/components/DailyTracker"));

export default function GuestActivityLog({ headerProps }) {
  const sheets = getBuiltInSheetOptions().map(({ id, title }) => ({ id, title }));

  return (
    <div
      className="dashboard-shell daily-log-page-shell min-h-screen bg-page text-text font-sans transition-colors duration-300"
      data-theme={headerProps.theme === "dark" ? undefined : headerProps.theme}
    >
      <AppHeader active="daily-log" {...headerProps} />
      <main className="app-page">
        <Suspense fallback={<AppLoadingFallback fullScreen={false} guest />}>
          <DailyTracker guestMode sheets={sheets} />
        </Suspense>
      </main>
    </div>
  );
}
