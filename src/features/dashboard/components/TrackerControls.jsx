import { Eye, EyeOff, Shuffle, X } from "lucide-react";
import Tooltip from "../../../shared/components/Tooltip";
import "./TrackerControls.css";

const FILTER_OPTIONS = [
  { value: "all", label: "All" },
  { value: "done", label: "Done" },
  { value: "skipped", label: "Skipped" },
  { value: "todo", label: "To do" },
  { value: "starred", label: "Starred" },
];

export default function TrackerControls({
  activeFilter,
  chipActive,
  collapseAll,
  expandAll,
  hideSkipped,
  randomQuestionActive = false,
  randomQuestionAvailable = false,
  showRandomQuestion = false,
  clearRandomQuestion,
  setActiveFilter,
  setHideSkipped,
  suggestRandomQuestion,
}) {
  return (
    <div className="tracker-controls">
      <div className="tracker-filter-set">
        <div className="tracker-filter-group" role="group" aria-label="Filter problems">
          {FILTER_OPTIONS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setActiveFilter(value)}
              aria-pressed={activeFilter === value}
              className={`tracker-filter-chip px-3 py-1 rounded-md text-xs font-medium transition-colors ${chipActive(value)}`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setHideSkipped((hidden) => !hidden)}
            aria-pressed={hideSkipped}
            aria-label={hideSkipped ? "Show skipped problems" : "Hide skipped problems"}
            className={`tracker-filter-chip tracker-skip-toggle px-3 py-1 rounded-md text-xs font-medium transition-colors ${chipActive("skip-visibility")}`}
          >
            {hideSkipped ? (
              <Eye size={14} aria-hidden="true" />
            ) : (
              <EyeOff size={14} aria-hidden="true" />
            )}
            <span>{hideSkipped ? "Show skip" : "Hide skip"}</span>
          </button>
        </div>
      </div>
      <span className="tracker-controls-spacer" aria-hidden="true" />
      <div
        className="tracker-bulk-actions flex items-center gap-2 text-xs text-muted"
        role="group"
        aria-label="Expand or collapse problem groups"
      >
        {showRandomQuestion && (
          <div className="relative inline-flex h-8 w-8 flex-shrink-0 items-center justify-center">
            <Tooltip label="Pick random" portal>
              <button
                type="button"
                onClick={suggestRandomQuestion}
                disabled={!randomQuestionAvailable}
                aria-label="Pick random"
                aria-pressed={randomQuestionActive}
                className={`grid h-8 w-8 place-items-center rounded-lg transition-colors hover:bg-rowHover hover:text-text disabled:cursor-not-allowed disabled:opacity-40 ${
                  randomQuestionActive ? "bg-rowHover text-accent" : ""
                }`}
              >
                <Shuffle size={16} aria-hidden="true" />
              </button>
            </Tooltip>
            {randomQuestionActive && (
              <span className="absolute -right-1 -top-1.5">
                <Tooltip label="Clear pick random" portal>
                  <button
                    type="button"
                    onClick={clearRandomQuestion}
                    aria-label="Clear pick random"
                    className="grid h-3.5 w-3.5 place-items-center rounded-full border border-[var(--border)] bg-rowHover text-muted transition-colors hover:text-text"
                  >
                    <X size={9} aria-hidden="true" />
                  </button>
                </Tooltip>
              </span>
            )}
          </div>
        )}
        <button type="button" onClick={expandAll} className="transition-colors hover:text-text">
          Expand all
        </button>
        <span aria-hidden="true">·</span>
        <button type="button" onClick={collapseAll} className="transition-colors hover:text-text">
          Collapse all
        </button>
      </div>
    </div>
  );
}
