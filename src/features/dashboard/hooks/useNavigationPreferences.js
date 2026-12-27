import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../../shared/lib/supabase";

export const DEFAULT_NAVIGATION_PREFERENCES = {
  tracker: true,
  companyProblems: true,
  dailyLog: true,
  people: true,
};

const SETTINGS_COLUMNS = "show_tracker, show_company_problems, show_daily_log, show_people";

function mapSettings(row) {
  return {
    tracker: row?.show_tracker ?? true,
    companyProblems: row?.show_company_problems ?? true,
    dailyLog: row?.show_daily_log ?? true,
    people: row?.show_people ?? true,
  };
}

function mapPreferenceToColumn(preference) {
  if (preference === "tracker") return "show_tracker";
  if (preference === "companyProblems") return "show_company_problems";
  if (preference === "dailyLog") return "show_daily_log";
  if (preference === "people") return "show_people";
  return null;
}

export default function useNavigationPreferences(userId) {
  const [preferenceState, setPreferenceState] = useState(() => ({
    userId,
    preferences: DEFAULT_NAVIGATION_PREFERENCES,
  }));
  const preferences =
    preferenceState.userId === userId
      ? preferenceState.preferences
      : DEFAULT_NAVIGATION_PREFERENCES;
  const [loading, setLoading] = useState(Boolean(userId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      setError("");
      return undefined;
    }

    let active = true;
    setLoading(true);
    setError("");
    const loadPreferences = async () => {
      try {
        const { data, error: loadError } = await supabase
          .from("user_settings")
          .select(SETTINGS_COLUMNS)
          .eq("user_id", userId)
          .maybeSingle();
        if (loadError) throw loadError;
        if (active) setPreferenceState({ userId, preferences: mapSettings(data) });
      } catch (loadError) {
        if (!active) return;
        console.error("Failed to load navigation preferences:", loadError);
        setError("Could not load navigation preferences. Apply the latest Supabase migration.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadPreferences();

    return () => {
      active = false;
    };
  }, [userId]);

  const setVisibility = useCallback(
    async (preference, visible) => {
      const column = mapPreferenceToColumn(preference);
      if (!userId || !column || saving) return false;

      const previousPreferences = preferences;
      const nextPreferences = { ...preferences, [preference]: visible };
      setPreferenceState({ userId, preferences: nextPreferences });
      setSaving(true);
      setError("");
      try {
        const { error: saveError } = await supabase.from("user_settings").upsert(
          {
            user_id: userId,
            show_tracker: nextPreferences.tracker,
            show_company_problems: nextPreferences.companyProblems,
            show_daily_log: nextPreferences.dailyLog,
            show_people: nextPreferences.people,
          },
          { onConflict: "user_id" },
        );
        if (saveError) throw saveError;
        return true;
      } catch (saveError) {
        console.error("Failed to save navigation preferences:", saveError);
        setPreferenceState({ userId, preferences: previousPreferences });
        setError("Could not save your navigation preferences. Please try again.");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [preferences, saving, userId],
  );

  return { preferences, loading, saving, error, setVisibility };
}
