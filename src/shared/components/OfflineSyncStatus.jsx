import { useEffect, useRef, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";
import Tooltip from "./Tooltip";

function getStatusText({ online, pendingCount, syncing, message }) {
  if (!online) {
    return pendingCount
      ? `Offline. ${pendingCount} ${pendingCount === 1 ? "change is" : "changes are"} saved here and will sync when you're back online.`
      : "Offline. Your changes will be saved here and sync when you're back online.";
  }
  if (message) return message;
  if (pendingCount) {
    return syncing
      ? `Syncing ${pendingCount} ${pendingCount === 1 ? "change" : "changes"}…`
      : `${pendingCount} ${pendingCount === 1 ? "change" : "changes"} waiting to sync.`;
  }
  return "Online. All changes are synced.";
}

export default function OfflineSyncStatus({
  online,
  pendingCount,
  syncing,
  message,
  onRetry,
}) {
  const statusText = getStatusText({ online, pendingCount, syncing, message });
  const StatusIcon = online ? Wifi : WifiOff;

  return (
    <Tooltip label={statusText} placement="bottom">
      <button
        type="button"
        className="icon-btn"
        aria-label={`Connection status: ${statusText}`}
      >
        <StatusIcon
          size={18}
          aria-hidden="true"
          style={{
            color: online && pendingCount === 0 && !message ? "var(--success)" : "var(--warning)",
          }}
        />
      </button>
    </Tooltip>
  );
}
