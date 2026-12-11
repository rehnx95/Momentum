import { useState } from "react";
import { Bell, BellOff, X } from "lucide-react";
import Tooltip from "../../../shared/components/Tooltip";
import useDailyPushNotifications, {
  isIosHomeScreenInstallRequired,
} from "../hooks/useDailyPushNotifications";

export default function DailyPushButton({ userId }) {
  const { status, busy, error, setEnabled } = useDailyPushNotifications(userId);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const iosInstallRequired = isIosHomeScreenInstallRequired();
  const enabled = status === "subscribed";
  const notice =
    error ||
    (iosInstallRequired
      ? "On iPhone or iPad, add Momentum to your Home Screen from Safari before enabling notifications."
      : status === "unsupported"
        ? "Use a browser that supports Web Push and service workers to enable notifications."
        : "");
  const actionLabel = enabled
    ? "Turn off daily 11 PM notification"
    : "Turn on daily 11 PM notification";

  const handleClick = async () => {
    if (iosInstallRequired || status === "unsupported") {
      setNoticeOpen(true);
      return;
    }

    const changed = await setEnabled(!enabled);
    setNoticeOpen(!changed);
  };

  return (
    <div className="relative flex items-center">
      <Tooltip label={actionLabel} placement="bottom">
        <button
          type="button"
          className="icon-btn"
          aria-label={actionLabel}
          aria-pressed={enabled}
          disabled={busy}
          onClick={() => void handleClick()}
        >
          {enabled ? (
            <Bell size={18} aria-hidden="true" style={{ color: "var(--success)" }} />
          ) : (
            <BellOff size={18} aria-hidden="true" />
          )}
        </button>
      </Tooltip>
      {noticeOpen && notice && (
        <div
          role={error ? "alert" : "status"}
          className="absolute right-0 top-full z-[110] mt-2 flex w-max max-w-[min(20rem,calc(100vw-2rem))] items-start gap-3 rounded-xl border border-subtle bg-panel px-4 py-3 text-sm text-text shadow-xl"
        >
          <span>{notice}</span>
          <button
            type="button"
            className="flex-shrink-0 rounded p-1 text-muted hover:text-text"
            aria-label="Dismiss notification message"
            onClick={() => setNoticeOpen(false)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
