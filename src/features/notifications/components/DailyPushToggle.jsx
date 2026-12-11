import useDailyPushNotifications, {
  isIosHomeScreenInstallRequired,
} from "../hooks/useDailyPushNotifications";

function getStatusLabel(status) {
  if (status === "subscribed") return "Enabled on this device";
  if (status === "granted") return "Permission granted; notifications are off";
  if (status === "denied") return "Blocked by browser settings";
  if (status === "unsupported") return "Push notifications are not supported here";
  return "Notifications are off";
}

export default function DailyPushToggle({ userId }) {
  const { status, busy, error, setEnabled } = useDailyPushNotifications(userId);
  const iosInstallRequired = isIosHomeScreenInstallRequired();
  const enabled = status === "subscribed";

  return (
    <section className="profile-sheet-progress profile-daily-push surface-card rounded-2xl border border-subtle bg-panel p-6">
      <header className="profile-progress-heading">
        <h2>Daily notification</h2>
      </header>
      {iosInstallRequired ? (
        <p className="text-sm text-muted">
          To enable push on iPhone or iPad, open Safari’s Share menu and choose “Add to Home
          Screen”. Then open Momentum from your Home Screen.
        </p>
      ) : status === "unsupported" ? (
        <p className="text-sm text-muted">
          Use a browser that supports Web Push and service workers to enable notifications.
        </p>
      ) : (
        <div className="profile-daily-push-row">
          <div>
            <p className="text-sm font-medium text-text">Daily progress reminder at 11:00 PM</p>
            <p className="mt-1 text-xs text-muted">
              Sent in this device’s local time. {getStatusLabel(status)}.
            </p>
          </div>
          <input
            className="profile-daily-push-switch"
            type="checkbox"
            role="switch"
            aria-label="Daily push notification"
            checked={enabled}
            disabled={busy}
            onChange={(event) => void setEnabled(event.target.checked)}
          />
        </div>
      )}
      {status === "denied" && !iosInstallRequired && (
        <p className="mt-3 rounded-lg border border-danger p-3 text-sm text-danger">
          Notifications are blocked. Change the permission for this site in your browser settings,
          then return here.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-danger p-3 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
