import { Search, X } from "lucide-react";

export default function TrackerSearch({
  value,
  onChange,
  ariaLabel = "Search problems",
  clearLabel = "Clear problem search",
}) {
  return (
    <div className="relative w-full sm:w-72">
      <Search
        size={15}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={ariaLabel}
        placeholder="Search problems…"
        className="h-10 w-full rounded-lg border border-subtle bg-panel pl-9 pr-9 text-sm text-text placeholder:text-muted outline-none transition-colors focus:border-accent focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={clearLabel}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-text"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
