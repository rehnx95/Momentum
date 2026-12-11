import GuestDailyTracker from "./GuestDailyTracker";
import DailyTrackerView from "./DailyTrackerView";
import useDailyLog from "../hooks/useDailyLog";

function AuthenticatedDailyTracker({ user, sheets, activityLog, askConfirmation }) {
  const daily = useDailyLog(user, activityLog);
  return <DailyTrackerView daily={daily} sheets={sheets} askConfirmation={askConfirmation} />;
}

export default function DailyTracker(props) {
  if (props.guestMode) return <GuestDailyTracker {...props} />;
  return <AuthenticatedDailyTracker {...props} />;
}
