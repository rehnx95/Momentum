import {
  ClipboardList,
  Code2,
  LayoutList,
  LogOut,
  Moon,
  Sun,
  User,
  UserPlus,
  Users,
} from "lucide-react";
import MomentumBrand from "./MomentumBrand";
import OfflineSyncStatus from "./OfflineSyncStatus";
import DailyPushButton from "../../features/notifications/components/DailyPushButton";
import FeedbackButton from "./FeedbackButton";
import Tooltip from "./Tooltip";
import { preloadForPath } from "../lib/preload";

const NAV = [
  { id: "tracker", label: "Tracker", path: "/tracker", icon: LayoutList },
  { id: "company-problems", label: "Practice", path: "/practice", icon: Code2 },
  { id: "daily-log", label: "Activity Log", path: "/daily-log", icon: ClipboardList },
  { id: "people", label: "People", path: "/people", icon: Users },
  { id: "profile", label: "Profile", path: "/profile", icon: User },
];

export default function AppHeader({
  active,
  onNavigate,
  onNavigateHome,
  theme,
  setTheme,
  onSignOut,
  onSignIn,
  isAuthenticated = true,
  userId,
  navigationPreferences,
  testDataTools,
  offlineSync,
}) {
  const visibleNavigation = NAV.filter(
    ({ id }) =>
      id === "profile" ||
      (id === "tracker" && (navigationPreferences?.tracker ?? true)) ||
      (id === "company-problems" && (navigationPreferences?.companyProblems ?? true)) ||
      (id === "daily-log" && (navigationPreferences?.dailyLog ?? true)) ||
      (id === "people" && (navigationPreferences?.people ?? true)),
  );

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <MomentumBrand onNavigate={() => (onNavigateHome || onNavigate)("/")} />
        <nav className="app-nav" aria-label="Main navigation">
          {visibleNavigation.map(({ id, label, path, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onPointerEnter={() => preloadForPath(path)}
              onFocus={() => preloadForPath(path)}
              onClick={() => onNavigate(path)}
              aria-current={active === id ? "page" : undefined}
              className={active === id ? "active" : ""}
            >
              <Icon size={17} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="app-header-actions">
          {testDataTools}
          <FeedbackButton placement="header" />
          {offlineSync && (
            <OfflineSyncStatus
              online={offlineSync.online}
              pendingCount={offlineSync.pendingCount}
              syncing={offlineSync.syncing}
              message={offlineSync.message}
              onRetry={() => void offlineSync.retrySync()}
            />
          )}
          {isAuthenticated && userId && <DailyPushButton userId={userId} />}
          <button
            type="button"
            className="icon-btn"
            onClick={() => setTheme((current) => (current === "dark" ? "light" : "dark"))}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {isAuthenticated ? (
            <Tooltip label="Sign out">
              <button
                type="button"
                className="icon-btn signout-btn"
                aria-label="Sign out"
                onClick={onSignOut}
              >
                <LogOut size={18} />
              </button>
            </Tooltip>
          ) : (
            <Tooltip label="Sign in or sign up">
              <button
                type="button"
                className="icon-btn"
                aria-label="Sign in or sign up"
                onClick={onSignIn}
              >
                <UserPlus size={18} />
              </button>
            </Tooltip>
          )}
        </div>
      </div>
    </header>
  );
}
