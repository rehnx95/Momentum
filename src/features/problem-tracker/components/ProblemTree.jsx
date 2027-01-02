import { memo, useState } from "react";
import { ChevronDown, ChevronRight, FileText, SkipForward, Star, StickyNote } from "lucide-react";
import Tooltip from "../../../shared/components/Tooltip";
import { getProblemDifficulty } from "../utils/problemDifficulty";
import ProblemNotesDialog from "./ProblemNotesDialog";

export function ProgressBar({ done, total }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <>
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-subtle"
      role="progressbar"
      aria-label={`${pct}% complete`}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
    >
      <div
        className="h-full rounded-full transition-all duration-300 ease-out"
        style={{
          width: `${pct}%`,
          backgroundColor: "var(--text)",
          minWidth: done > 0 ? "2px" : 0,
          borderRadius: pct > 0 && pct < 3 ? "2px" : undefined,
        }}
      />
    </div>
    {localNotesOpen && (
      <ProblemNotesDialog
        problem={prob}
        value={localNotes}
        onClose={() => setLocalNotesOpen(false)}
        onSave={(id, value) => {
          setLocalNotes(value);
          try {
            const stored = JSON.parse(
              localStorage.getItem("momentum:learning-notes") || "{}",
            );
            const next = stored && typeof stored === "object" ? { ...stored } : {};
            if (value.trim()) next[id] = value;
            else delete next[id];
            localStorage.setItem("momentum:learning-notes", JSON.stringify(next));
          } catch {
            // ignore storage errors
          }
          setLocalNotesOpen(false);
        }}
      />
    )}
    </>
  );
}

const difficultyStyles = {
  Easy: "bg-emerald-500/10 text-emerald-400",
  Medium: "bg-[#FFA116]/10 text-[#FFA116]",
  Hard: "bg-rose-500/10 text-rose-400",
};

function YouTubeIcon() {
  return (
    <svg width="18" height="13" viewBox="0 0 18 13" aria-hidden="true">
      <rect x="0.5" y="0.5" width="17" height="12" rx="3.5" fill="#FF0000" />
      <path d="M7.25 3.5v6l5-3-5-3Z" fill="#FFFFFF" />
    </svg>
  );
}

function LeetCodeIcon() {
  return (
    <svg width="13" height="15.3" viewBox="0 0 94 111" aria-hidden="true" focusable="false">
      <path
        fill="#FFA116"
        d="M67.507 83.066a6.367 6.367 0 0 1 9.016.015 6.394 6.394 0 0 1-.015 9.032L65.435 103.17c-10.216 10.2-26.875 10.349-37.263.343-.06-.057-4.685-4.593-19.945-19.556-10.152-9.954-11.163-25.882-1.61-36.11l17.812-19.072c9.481-10.153 26.958-11.263 37.799-2.496l16.177 13.083a6.394 6.394 0 0 1 .956 8.98 6.368 6.368 0 0 1-8.965.958L54.219 36.217c-5.67-4.584-15.587-3.955-20.48 1.284L15.929 56.573c-4.65 4.98-4.141 13.001 1.218 18.256a546172.33 546172.33 0 0 0 19.851 19.465c5.401 5.202 14.134 5.124 19.437-.17l11.073-11.058z"
      />
      <path
        fill="#B3B3B3"
        d="M40.607 72.001c-3.521 0-6.375-2.859-6.375-6.386s2.854-6.386 6.375-6.386h47.018c3.52 0 6.375 2.859 6.375 6.386s-2.854 6.386-6.375 6.386H40.607z"
      />
      <path
        fill="var(--text)"
        d="M49.412 2.023a6.367 6.367 0 0 1 9.011-.3 6.394 6.394 0 0 1 .3 9.027L15.929 56.573c-4.65 4.979-4.141 13 1.218 18.256l19.763 19.38a6.394 6.394 0 0 1 .097 9.031 6.367 6.367 0 0 1-9.016.097L8.227 83.957c-10.152-9.955-11.163-25.883-1.61-36.11L49.413 2.022z"
      />
    </svg>
  );
}

function ResourceLink({ link, title }) {
  const resourceLabel =
    link.type === "article" ? "Article" : link.type === "youtube" ? "YouTube" : "LeetCode";
  return (
    <Tooltip label={link.type === "article" ? "Read article" : `Open on ${resourceLabel}`} portal>
      <a
        href={link.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={
          link.type === "article"
            ? `Read article for ${title}`
            : `Open ${title} on ${resourceLabel}`
        }
        className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-200 hover:bg-rowHover hover:text-text"
      >
        {link.type === "article" ? (
          <FileText size={14} aria-hidden="true" />
        ) : link.type === "youtube" ? (
          <YouTubeIcon />
        ) : (
          <LeetCodeIcon />
        )}
      </a>
    </Tooltip>
  );
}

function CompanyNames({ companies, title }) {
  const visibleCompanies = companies.slice(0, 3);
  const remainingCount = companies.length - visibleCompanies.length;
  const visibleNames = visibleCompanies.join(", ");

  return (
    <span className="company-problems-company-list text-xs text-muted">
      <span className="company-problems-company-preview">{visibleNames}</span>
      {remainingCount > 0 && (
        <>
          <Tooltip
            label={
              <span className="company-problems-company-tooltip-content">
                <strong className="mb-1 block">{title} companies</strong>
                <span>{companies.join(", ")}</span>
              </span>
            }
            tooltipClassName="company-problems-company-tooltip"
            className="company-problems-company-more-anchor"
            portal
            placement="top"
          >
            <button
              type="button"
              className="font-medium text-text"
              aria-label={`Show all ${companies.length} companies for ${title}`}
            >
              +{remainingCount} more
            </button>
          </Tooltip>
        </>
      )}
    </span>
  );
}

export const ProblemRow = memo(function ProblemRow({
  prob,
  state,
  onToggle,
  onSkip,
  onStar,
  onOpenNotes,
  isStarred = false,
  hasNotes = false,
  showBuiltinMetadata = false,
  reserveLeetCodeColumn = false,
  showCompanyMetadata = false,
  disabled = false,
}) {
  const isDone = state === "done";
  const isSkip = state === "skipped";
  const [localStarred, setLocalStarred] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem("momentum:learning-starred") || "[]")).has(
        prob.id,
      );
    } catch {
      return false;
    }
  });
  const [localNotes, setLocalNotes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("momentum:learning-notes") || "{}")?.[prob.id] || "";
    } catch {
      return "";
    }
  });
  const [localNotesOpen, setLocalNotesOpen] = useState(false);
  const effectiveStarred = isStarred || localStarred;
  const effectiveHasNotes = hasNotes || Boolean(localNotes.trim());
  const links = showBuiltinMetadata
    ? Array.isArray(prob.links)
      ? prob.links
      : prob.link
        ? [prob.link]
        : []
    : [];
  const resourceLinks = links.filter(
    (link) =>
      (link?.type === "youtube" ||
        link?.type === "leetcode" ||
        link?.type === "practice" ||
        link?.type === "article") &&
      typeof link.url === "string" &&
      link.url,
  );
  const articleLink = resourceLinks.find((link) => link.type === "article");
  const leetcodeLink = resourceLinks.find((link) => link.type === "leetcode");
  const youtubeLink = resourceLinks.find((link) => link.type === "youtube");
  const practiceLink = resourceLinks.find((link) => link.type === "practice");
  const difficulty = showBuiltinMetadata ? getProblemDifficulty(prob) : undefined;
  const reserveResourceColumns = reserveLeetCodeColumn || showCompanyMetadata;
  const hasArticleColumn = Boolean(articleLink || reserveResourceColumns);
  const hasLeetCodeColumn = Boolean(leetcodeLink || reserveResourceColumns);
  const companyNames = Array.isArray(prob.company_names)
    ? prob.company_names
    : prob.company_name
      ? prob.company_name.split(", ")
      : [];
  const actionGridColumns = showCompanyMetadata
    ? "grid-cols-[3rem_3.25rem_1.25rem_1.25rem_1.25rem_1.25rem_1.25rem_1.25rem_1.25rem] mobile:grid-cols-[3rem_1.5rem_1.25rem_1.25rem_1.25rem_1.25rem_1.25rem_1.25rem_1.25rem]"
    : showBuiltinMetadata
      ? hasArticleColumn && hasLeetCodeColumn
        ? "grid-cols-[auto_1.25rem_1.25rem_1.25rem_1.25rem_1.25rem_1.25rem]"
        : hasArticleColumn || hasLeetCodeColumn
          ? "grid-cols-[auto_1.25rem_1.25rem_1.25rem_1.25rem_1.25rem_1.25rem]"
          : "grid-cols-[auto_1.25rem_1.25rem_1.25rem_1.25rem]"
      : "grid-cols-[1.25rem_1.25rem_1.25rem]";

  return (
    <div
      className={`problem-row group flex items-center gap-3 py-2 pl-3 pr-1 rounded-lg transition-colors duration-200 ${isSkip ? "opacity-50 bg-skippedRow" : ""}`}
    >
      <button
        type="button"
        onClick={() => onToggle(prob.id)}
        disabled={disabled}
        role="checkbox"
        aria-checked={isDone}
        aria-label={isDone ? `Mark ${prob.title} as not done` : `Mark ${prob.title} as done`}
        className={`w-[22px] h-[22px] flex-shrink-0 rounded-md border-2 flex items-center justify-center transition-all duration-200 ${isDone ? "bg-accent border-accent" : "border-accent/60 bg-transparent hover:border-accent"}`}
      >
        {isDone && (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="text-onAccent">
            <path
              d="M2 7l3.5 3.5L12 4.5"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </button>

      <div className="min-w-0 flex-1">
        {practiceLink ? (
          <a
            href={practiceLink.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${prob.title} on TakeUForward`}
            className="text-left text-base leading-snug text-text transition-colors duration-200 hover:text-accent"
          >
            {prob.title}
          </a>
        ) : (
          <span className="text-left text-base leading-snug text-text">{prob.title}</span>
        )}
        {showCompanyMetadata && <CompanyNames companies={companyNames} title={prob.title} />}
      </div>

      <div
        className={`grid flex-shrink-0 items-center gap-x-1 mobile:gap-x-0 ${actionGridColumns}`}
      >
        {showCompanyMetadata && (
          <Tooltip
            label={
              Number.isFinite(prob.frequency)
                ? `Frequency: ${prob.frequency}%`
                : "Frequency unavailable"
            }
            className="company-problems-frequency-anchor"
            portal
          >
            <span
              className="company-problems-frequency"
              aria-label={
                Number.isFinite(prob.frequency)
                  ? `Frequency ${prob.frequency}%`
                  : "Frequency unavailable"
              }
              tabIndex={0}
            >
              {Number.isFinite(prob.frequency) ? `${prob.frequency}%` : "—"}
            </span>
          </Tooltip>
        )}

        {(difficulty || showCompanyMetadata) && (
          <span
            className={`company-problems-difficulty justify-self-start rounded-md px-1 py-1 text-xs font-medium mobile:inline-flex mobile:h-6 mobile:w-6 mobile:items-center mobile:justify-center mobile:px-0 mobile:py-0 ${difficultyStyles[difficulty] || ""}`}
          >
            {difficulty ? (
              <>
                <span className="mobile:hidden">{difficulty}</span>
                <span className="hidden mobile:inline" aria-hidden="true">
                  {difficulty[0]}
                </span>
              </>
            ) : (
              <span aria-hidden="true">—</span>
            )}
          </span>
        )}

        {showBuiltinMetadata ? (
          <>
            {hasArticleColumn &&
              (articleLink ? (
                <ResourceLink link={articleLink} title={prob.title} />
              ) : (
                <span aria-hidden="true" />
              ))}
            {hasLeetCodeColumn &&
              (leetcodeLink ? (
                <ResourceLink link={leetcodeLink} title={prob.title} />
              ) : (
                <span aria-hidden="true" />
              ))}
            {youtubeLink ? (
              <ResourceLink link={youtubeLink} title={prob.title} />
            ) : (
              <span aria-hidden="true" />
            )}
          </>
        ) : (
          <span aria-hidden="true" />
        )}

        <Tooltip label={isSkip ? "Unskip" : "Skip"} portal>
          <button
            type="button"
            onClick={() => onSkip(prob.id)}
            disabled={disabled}
            aria-label={isSkip ? `Unskip ${prob.title}` : `Skip ${prob.title}`}
            className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md transition-colors duration-200 ${isSkip ? "text-muted bg-rowHover" : "text-muted hover:text-text hover:bg-rowHover"}`}
          >
            <SkipForward size={16} aria-hidden="true" />
          </button>
        </Tooltip>
        <Tooltip label={effectiveStarred ? "Unstar" : "Star"} portal>
          <button
            type="button"
            onClick={() => {
              if (onStar) onStar(prob.id);
              else {
                setLocalStarred((current) => {
                  const next = !current;
                  try {
                    const stored = new Set(
                      JSON.parse(localStorage.getItem("momentum:learning-starred") || "[]"),
                    );
                    if (next) stored.add(prob.id);
                    else stored.delete(prob.id);
                    localStorage.setItem(
                      "momentum:learning-starred",
                      JSON.stringify([...stored]),
                    );
                  } catch {
                    // ignore storage errors
                  }
                  return next;
                });
              }
            }}
            disabled={disabled}
            aria-label={effectiveStarred ? `Unstar ${prob.title}` : `Star ${prob.title}`}
            aria-pressed={effectiveStarred}
            className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md transition-colors duration-200 ${effectiveStarred ? "text-accent bg-rowHover" : "text-muted hover:text-text hover:bg-rowHover"}`}
          >
            <Star size={16} fill={effectiveStarred ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        </Tooltip>
        <Tooltip label={effectiveHasNotes ? "Edit notes" : "Add notes"} portal>
          <button
            type="button"
            onClick={() => {
              if (onOpenNotes) onOpenNotes(prob.id);
              else setLocalNotesOpen(true);
            }}
            disabled={disabled}
            aria-label={effectiveHasNotes ? `Edit notes for ${prob.title}` : `Add notes for ${prob.title}`}
            className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md transition-colors duration-200 ${effectiveHasNotes ? "text-accent bg-rowHover" : "text-muted hover:text-text hover:bg-rowHover"}`}
          >
            <StickyNote
              size={16}
              fill={effectiveHasNotes ? "currentColor" : "none"}
              aria-hidden="true"
            />
          </button>
        </Tooltip>
      </div>
    </div>
  );
});

export const SubSectionRow = memo(function SubSectionRow({
  sub,
  expanded,
  onToggle,
  progressState,
  onToggleProb,
  onSkipProb,
  onStarProb,
  onOpenNotes,
  starred,
  notes,
  hideSkipped,
  filter,
  showBuiltinMetadata = false,
  reserveLeetCodeColumn = false,
}) {
  const done = sub.problems.filter((p) => progressState(p.id) === "done").length;
  const total = sub.problems.length;

  let visible = sub.problems;
  if (hideSkipped) {
    visible = visible.filter((p) => progressState(p.id) !== "skipped");
  }

  if (filter === "done") {
    visible = visible.filter((p) => progressState(p.id) === "done");
  } else if (filter === "skipped") {
    visible = visible.filter((p) => progressState(p.id) === "skipped");
  } else if (filter === "todo") {
    visible = visible.filter((p) => progressState(p.id) === "todo");
  } else if (filter === "starred") {
    visible = visible.filter((p) => starred?.has(p.id));
  }

  return (
    <div className="ml-4 pl-3 border-l border-subtle">
      <button
        onClick={() => onToggle(sub.id)}
        className="w-full flex items-center gap-2 py-2 text-sm group text-left hover:text-text transition-colors"
      >
        {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        <span className="font-medium text-text">{sub.title}</span>
        <div className="flex-1 mx-2">
          <ProgressBar done={done} total={total} />
        </div>
        <span className="text-xs text-muted tabular-nums">
          {done}/{total}
        </span>
      </button>

      {expanded && (
        <div className="surface-card mt-2 mb-2 bg-panel rounded-xl border border-subtle p-2">
          {visible.length > 0 ? (
            visible.map((p) => (
              <ProblemRow
                key={p.id}
                prob={p}
                state={progressState(p.id)}
                onToggle={onToggleProb}
                onSkip={onSkipProb}
                onStar={onStarProb}
                onOpenNotes={onOpenNotes}
                isStarred={starred?.has(p.id)}
                hasNotes={Boolean(notes?.[p.id]?.trim())}
                showBuiltinMetadata={showBuiltinMetadata}
                reserveLeetCodeColumn={reserveLeetCodeColumn}
              />
            ))
          ) : (
            <div className="py-4 text-center text-xs text-muted">No problems match the filter</div>
          )}
        </div>
      )}
    </div>
  );
});

export const StepRow = memo(function StepRow({
  step,
  progressState,
  expandedSteps,
  onToggleStep,
  expandedSubs,
  onToggleSub,
  onToggleProb,
  onSkipProb,
  onStarProb,
  onOpenNotes,
  starred,
  notes,
  hideSkipped,
  filter,
  showBuiltinMetadata = false,
  reserveLeetCodeColumn = false,
}) {
  const done = step.subsections.reduce(
    (sum, s) => sum + s.problems.filter((p) => progressState(p.id) === "done").length,
    0,
  );
  const total = step.subsections.reduce((sum, s) => sum + s.problems.length, 0);
  const expanded = expandedSteps.has(step.id);

  return (
    <div className="surface-card mb-2 overflow-hidden rounded-xl border border-subtle bg-panel">
      <button
        onClick={() => onToggleStep(step.id)}
        aria-expanded={expanded}
        className="grid w-full grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-rowHover md:grid-cols-[1.5rem_minmax(0,1fr)_14rem_3.5rem]"
      >
        <span className="flex h-6 w-6 items-center justify-center">
          {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </span>
        <h2 className="min-w-0 text-lg font-semibold leading-snug text-text">{step.title}</h2>
        <div className="hidden md:block">
          <ProgressBar done={done} total={total} />
        </div>
        <span className="text-right text-sm tabular-nums text-muted">
          {done}/{total}
        </span>
      </button>

      {expanded && (
        <div className="px-4 pb-2">
          {step.subsections.map((sub) => (
            <SubSectionRow
              key={sub.id}
              sub={sub}
              expanded={expandedSubs.has(sub.id)}
              onToggle={onToggleSub}
              progressState={progressState}
              onToggleProb={onToggleProb}
              onSkipProb={onSkipProb}
              onStarProb={onStarProb}
              onOpenNotes={onOpenNotes}
              starred={starred}
              notes={notes}
              hideSkipped={hideSkipped}
              filter={filter}
              showBuiltinMetadata={showBuiltinMetadata}
              reserveLeetCodeColumn={reserveLeetCodeColumn}
            />
          ))}
        </div>
      )}
    </div>
  );
});
