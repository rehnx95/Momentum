import { useCallback, useEffect, useRef, useState } from "react";
import AppDialog from "../../../shared/components/AppDialog";
import DailyTrackerView from "./DailyTrackerView";
import useGuestDailyLog from "../hooks/useGuestDailyLog";

export default function GuestDailyTracker({ sheets }) {
  const daily = useGuestDailyLog();
  const [dialog, setDialog] = useState(null);
  const dialogResolver = useRef(null);
  const askConfirmation = useCallback(
    (message, title = "Are you sure?") =>
      new Promise((resolve) => {
        dialogResolver.current = resolve;
        setDialog({ type: "confirm", title, message });
      }),
    [],
  );
  const closeDialog = useCallback((confirmed = false) => {
    const resolve = dialogResolver.current;
    dialogResolver.current = null;
    setDialog(null);
    resolve?.(confirmed);
  }, []);

  useEffect(
    () => () => {
      dialogResolver.current?.(false);
      dialogResolver.current = null;
    },
    [],
  );

  return (
    <>
      <DailyTrackerView daily={daily} sheets={sheets} askConfirmation={askConfirmation} />
      {dialog && (
        <AppDialog
          dialog={dialog}
          onClose={() => closeDialog(false)}
          onConfirm={() => closeDialog(true)}
        />
      )}
    </>
  );
}
