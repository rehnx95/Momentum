export default function NavigationPreferences({
  preferences,
  loading,
  saving,
  error,
  onVisibilityChange,
}) {
  return (
    <section className="profile-sheet-progress profile-navigation-preferences surface-card rounded-2xl border border-subtle bg-panel p-6">
      <header className="profile-progress-heading">
        <h2>Navigation preferences</h2>
      </header>
      {error && (
        <p role="alert" className="rounded-lg border border-danger bg-panel p-3 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="profile-navigation-list">
        {[
          { key: "tracker", label: "Tracker" },
          { key: "dailyLog", label: "Activity Log" },
          { key: "people", label: "People" },
        ].map(({ key, label }) => (
          <label key={key} className="profile-navigation-row">
            <span>{label}</span>
            <input
              type="checkbox"
              checked={preferences?.[key] ?? true}
              disabled={loading || saving}
              onChange={(event) => void onVisibilityChange?.(key, event.target.checked)}
              aria-label={`Show ${label} in navigation`}
            />
          </label>
        ))}
      </div>
      {saving && (
        <p role="status" className="text-xs text-muted">
          Saving navigation preferences…
        </p>
      )}
    </section>
  );
}
