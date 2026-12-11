import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getLocalDateKey } from "../../../shared/utils/date";
import {
  getSleepMinutes,
  getStudyMinutes,
  splitIntervalByDay,
  validateDay,
} from "../../../shared/utils/time";
import { getActivityKey } from "../lib/activityColor";
import { emptyLog, getDailyLogViewMode, normalizeLog, setDailyLogViewMode } from "../lib/dailyLogModel";
import useDailyLogActivities from "./useDailyLogActivities";

const LOGS_KEY = "momentum:guest:daily-logs";
const COLORS_KEY = "momentum:guest:activity-colors";
const EMPTY_PROBLEM_COUNTS = {};

function shiftDate(dateKey, days) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(year, month - 1, day + days);
  return getLocalDateKey(date);
}

function readObject(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "{}");
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  } catch (error) {
    console.warn(`Could not read guest data from ${key}:`, error);
    return {};
  }
}

function readInitialState() {
  const today = getLocalDateKey();
  const logs = Object.fromEntries(
    Object.entries(readObject(LOGS_KEY)).map(([date, log]) => [
      date,
      normalizeLog(log, date),
    ]),
  );
  return {
    today,
    logs,
    currentLog: logs[today] || emptyLog(today),
    colors: readObject(COLORS_KEY),
    viewMode: getDailyLogViewMode("guest"),
  };
}

export default function useGuestDailyLog() {
  const [initial] = useState(readInitialState);
  const today = initial.today;
  const [date, setDateState] = useState(today);
  const dateRef = useRef(today);
  const [log, setLogState] = useState(initial.currentLog);
  const logRef = useRef(initial.currentLog);
  const [logsByDate, setLogsByDate] = useState(initial.logs);
  const logsByDateRef = useRef(initial.logs);
  const [activityColors, setActivityColors] = useState(initial.colors);
  const [viewMode, setViewMode] = useState(initial.viewMode);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const [runningTimer, setRunningTimer] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("momentum:running-timer:guest") || "null");
    } catch (error) {
      console.warn("Could not read the guest timer:", error);
      return null;
    }
  });
  const [timerNow, setTimerNow] = useState(Date.now());

  const setLog = useCallback((update) => {
    const nextLog = typeof update === "function" ? update(logRef.current) : update;
    logRef.current = nextLog;
    setLogState(nextLog);
    const nextLogs = { ...logsByDateRef.current, [nextLog.date]: nextLog };
    logsByDateRef.current = nextLogs;
    setLogsByDate(nextLogs);
    setDirty(true);
    setStatus("Saving soon…");
    try {
      localStorage.setItem(LOGS_KEY, JSON.stringify(nextLogs));
      setMessage("");
    } catch (error) {
      console.error("Could not save guest Activity Log locally:", error);
      setStatus("Could not save");
      setMessage("Your Activity Log could not be saved in this browser.");
    }
  }, []);

  const saveNow = useCallback(async () => {
    setSaving(true);
    try {
      localStorage.setItem(LOGS_KEY, JSON.stringify(logsByDateRef.current));
      setDirty(false);
      setStatus("Saved");
      setMessage("");
      return true;
    } catch (error) {
      console.error("Could not save guest Activity Log locally:", error);
      setStatus("Could not save");
      setMessage("Your Activity Log could not be saved in this browser.");
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  useEffect(() => {
    if (!dirty) return undefined;
    const timer = window.setTimeout(() => void saveNow(), 250);
    return () => window.clearTimeout(timer);
  }, [dirty, logsByDate, saveNow]);

  const activities = useDailyLogActivities(logRef, setLog);
  const setActivityColor = useCallback((name, color) => {
    const nextColors = { ...activityColors, [getActivityKey(name)]: color };
    try {
      localStorage.setItem(COLORS_KEY, JSON.stringify(nextColors));
      setActivityColors(nextColors);
    } catch (error) {
      console.error("Could not save guest Activity Log colors:", error);
      setMessage("Your activity color could not be saved in this browser.");
    }
  }, [activityColors]);

  const allLogs = useMemo(() => {
    return Object.values(logsByDate).sort((first, second) =>
      second.date.localeCompare(first.date),
    );
  }, [logsByDate]);
  const activityLog = useMemo(
    () =>
      Object.fromEntries(
        Object.values(logsByDate)
          .map((entry) => [entry.date, getStudyMinutes(entry) / 60])
          .filter(([, hours]) => hours > 0),
      ),
    [logsByDate],
  );
  const currentStreak = useMemo(() => {
    const activeDates = new Set(Object.keys(activityLog));
    const cursor = new Date(`${today}T00:00:00`);
    if (!activeDates.has(today)) cursor.setDate(cursor.getDate() - 1);
    let streak = 0;
    while (activeDates.has(getLocalDateKey(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }, [activityLog, today]);
  const problemCounts = EMPTY_PROBLEM_COUNTS;
  const validation = useMemo(() => validateDay(log), [log]);
  const changeDate = useCallback(
    async (nextDate) => {
      if (!nextDate || nextDate > today) return false;
      const nextLog =
        logsByDateRef.current[nextDate] ||
        emptyLog(nextDate);
      dateRef.current = nextDate;
      logRef.current = nextLog;
      setDateState(nextDate);
      setLogState(nextLog);
      return true;
    },
    [today],
  );
  const shift = useCallback(
    (days) => {
      const nextDate = shiftDate(dateRef.current, days);
      if (nextDate <= today) void changeDate(nextDate);
    },
    [changeDate, today],
  );
  const changeViewMode = useCallback(async (nextMode) => {
    if (!["daily", "full", "trends"].includes(nextMode)) return false;
    setViewMode(nextMode);
    if (!setDailyLogViewMode("guest", nextMode)) {
      setMessage("Could not save your Daily Log view preference.");
    }
    return true;
  }, []);
  const clearAllLogs = useCallback(async () => {
    const emptyLogs = {};
    logsByDateRef.current = emptyLogs;
    setLogsByDate(emptyLogs);
    const currentLog = emptyLog(dateRef.current);
    logRef.current = currentLog;
    setLogState(currentLog);
    setDirty(true);
    return saveNow();
  }, [saveNow]);
  const startTimer = useCallback(
    async (activityId, activityName, color) => {
      if (runningTimer) return false;
      const timer = {
        timerId: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
        activityId,
        activityName,
        color,
        startedAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem("momentum:running-timer:guest", JSON.stringify(timer));
        setRunningTimer(timer);
        setTimerNow(Date.now());
        setMessage("");
        return true;
      } catch (error) {
        console.error("Could not save guest timer:", error);
        setMessage("Your timer could not be saved in this browser.");
        return false;
      }
    },
    [runningTimer],
  );

  useEffect(() => {
    if (!runningTimer) return undefined;
    const timer = window.setInterval(() => setTimerNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [runningTimer]);

  const stopTimer = useCallback(async () => {
    if (!runningTimer) return false;
    const start = new Date(runningTimer.startedAt);
    const end = new Date();
    const segments = splitIntervalByDay(start, end);
    for (const segment of segments) {
      const baseLog =
        segment.date === dateRef.current
          ? logRef.current
          : logsByDateRef.current[segment.date] || emptyLog(segment.date);
      const task = baseLog.custom_tasks.find((item) => item.id === runningTimer.activityId);
      const timerTask = {
        id: runningTimer.activityId,
        name: runningTimer.activityName,
        slots: [],
        ...(runningTimer.color ? { color: runningTimer.color } : {}),
      };
      const nextLog = {
        ...baseLog,
        custom_tasks: task
          ? baseLog.custom_tasks.map((item) =>
              item.id === task.id ? { ...item, slots: [...item.slots, segment.slot] } : item,
            )
          : [...baseLog.custom_tasks, { ...timerTask, slots: [segment.slot] }],
      };
      const nextLogs = { ...logsByDateRef.current, [segment.date]: nextLog };
      logsByDateRef.current = nextLogs;
      setLogsByDate(nextLogs);
      if (segment.date === dateRef.current) {
        logRef.current = nextLog;
        setLogState(nextLog);
      }
    }
    setDirty(true);
    setStatus("Saving soon…");
    try {
      localStorage.removeItem("momentum:running-timer:guest");
      setRunningTimer(null);
      setTimerNow(Date.now());
      return true;
    } catch (error) {
      console.error("Could not clear guest timer:", error);
      setMessage("Your timer could not be stopped in this browser.");
      return false;
    }
  }, [logsByDateRef, runningTimer]);

  return {
    date,
    log,
    setLog,
    loading: false,
    loadFailed: false,
    saving,
    clearingHistory: false,
    status,
    message,
    setMessage,
    viewMode,
    changeViewMode,
    activeCustomTasks: log.custom_tasks,
    activityColors,
    activityLog,
    currentStreak,
    problemCounts,
    allLogs,
    allLogsLoading: false,
    hasOlderLogs: false,
    olderLogsLoading: false,
    runningTimer,
    timerNow,
    validation,
    dirty,
    studiedMinutes: getStudyMinutes(log),
    sleptMinutes: getSleepMinutes(log),
    changeDate,
    shiftDate: shift,
    ...activities,
    setActivityColor,
    saveLog: saveNow,
    overwriteConflict: saveNow,
    reloadConflict: async () => true,
    loadOlderLogs: async () => false,
    clearAllLogs,
    startTimer,
    stopTimer,
    quickAdd: async () => false,
    saveNow,
    retryLoad: async () => true,
  };
}
