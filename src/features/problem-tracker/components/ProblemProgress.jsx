import { Check } from "lucide-react";
import { getProblemDifficulty } from "../utils/problemDifficulty";

const BUILTIN_GAUGE_FILL_TRANSITION = "stroke-dasharray 900ms cubic-bezier(0.16, 1, 0.3, 1)";

export const BUILTIN_DIFFICULTIES = [
  { name: "Easy", label: "Easy", color: "#34D399" },
  { name: "Medium", label: "Med.", color: "#FFA116" },
  { name: "Hard", label: "Hard", color: "#FB7185" },
];

export function getBuiltinDifficultyStats(sheetProblems, progressState) {
  const stats = Object.fromEntries(
    BUILTIN_DIFFICULTIES.map(({ name }) => [name, { done: 0, total: 0 }]),
  );
  sheetProblems.forEach((problem) => {
    const difficulty = getProblemDifficulty(problem);
    if (!stats[difficulty]) return;
    stats[difficulty].total += 1;
    if (progressState(problem.id) === "done") stats[difficulty].done += 1;
  });
  return stats;
}

export function ProgressGauge({ done, total, skipped, centerLabel, ariaLabel, segments }) {
  const circumference = 2 * Math.PI * 42;
  return (
    <div className="relative flex h-full flex-1 items-center justify-center overflow-hidden rounded-lg bg-[var(--surface-raised)]">
      <div
        className="relative aspect-square w-full max-w-[160px] overflow-hidden"
        role="img"
        aria-label={ariaLabel}
      >
        <div className="absolute left-1/2 top-1/2 h-[113%] w-[113%] translate-x-[-50%] translate-y-[-44%]">
          <svg
            viewBox="0 0 100 100"
            className="absolute left-0 top-0 h-full w-full fill-transparent"
            aria-hidden="true"
          >
            <defs>
              <clipPath id="progress-gauge-arc-mask">
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M21.3622 21.3622C5.54592 37.1784 5.54592 62.8216 21.3622 78.6378C21.9479 79.2234 21.9479 80.1733 21.3622 80.7591C20.7764 81.3449 19.8266 81.3449 19.2408 80.7591C2.25303 63.7713 2.25303 36.2287 19.2408 19.2409C36.2286 2.25305 63.7713 2.25305 80.7591 19.2409C97.7469 36.2287 97.7469 62.8216 80.7591 80.7591C80.1733 81.3449 79.2233 81.3449 78.6378 80.7591C78.052 80.1734 78.052 79.2234 78.6378 78.6378C94.454 62.8216 94.454 37.1784 78.6378 21.3622C62.8216 5.54594 37.1784 5.54594 21.3622 21.3622Z"
                />
              </clipPath>
            </defs>
            <g clipPath="url(#progress-gauge-arc-mask)">
              {segments.map(({ name, color, rotation, trackLength, solvedLength }) => (
                <g key={name} transform={`rotate(${rotation} 50 50)`}>
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="transparent"
                    stroke={color}
                    strokeOpacity="0.2"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={`${trackLength} ${circumference - trackLength}`}
                    strokeDashoffset="66"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="transparent"
                    stroke={color}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={`${solvedLength} ${circumference - solvedLength}`}
                    strokeDashoffset="66"
                    style={{ transition: BUILTIN_GAUGE_FILL_TRANSITION }}
                  />
                </g>
              ))}
            </g>
          </svg>
        </div>
        <div className="absolute inset-0">
          <div className="pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 whitespace-nowrap text-sm text-[var(--text)]">
            <div className="tabular-nums">
              <span className="text-3xl font-semibold leading-[32px]">{done}</span>
              <span>/{total}</span>
            </div>
            <div className="relative">
              <Check
                size={12}
                className="absolute right-[calc(100%+2px)] top-1/2 -translate-y-1/2 text-emerald-400"
                aria-hidden="true"
              />
              {centerLabel}
            </div>
          </div>
          <div className="absolute bottom-[8%] left-1/2 -translate-x-1/2 whitespace-nowrap text-xs text-[var(--muted)]">
            <span className="font-semibold">{skipped}</span> Skipped
          </div>
        </div>
      </div>
    </div>
  );
}

export function BuiltInProgressGauge({ done, total, skipped, difficultyStats }) {
  const circumference = 2 * Math.PI * 42;
  const trackLength = (circumference * 254) / 360;
  const difficultyTotal = BUILTIN_DIFFICULTIES.reduce(
    (sum, { name }) => sum + difficultyStats[name].total,
    0,
  );
  let rotation = 225;
  const segments = BUILTIN_DIFFICULTIES.map(({ name, color }) => {
    const stats = difficultyStats[name];
    const segmentLength = difficultyTotal > 0 ? (trackLength * stats.total) / difficultyTotal : 0;
    const segment = {
      name,
      color,
      rotation,
      trackLength: segmentLength,
      solvedLength: stats.total > 0 ? (segmentLength * stats.done) / stats.total : 0,
    };
    rotation += (segmentLength / circumference) * 360 + 8;
    return segment;
  });

  return (
    <ProgressGauge
      done={done}
      total={total}
      skipped={skipped}
      centerLabel="Solved"
      ariaLabel={`${done} of ${total} problems solved, ${skipped} skipped`}
      segments={segments}
    />
  );
}

export function BuiltInDifficultyProgress({ stats }) {
  return (
    <div className="flex h-full w-[90px] flex-none flex-col gap-2">
      {BUILTIN_DIFFICULTIES.map(({ name, label, color }) => {
        const { done, total } = stats[name];
        return (
          <div
            key={name}
            className="flex w-full flex-1 flex-col items-center justify-center gap-1 rounded border border-[var(--border)] bg-page text-center leading-tight"
            role="group"
            aria-label={`${name}: ${done} solved out of ${total}`}
          >
            <span className="text-xs font-medium" style={{ color }}>
              {label}
            </span>
            <span className="text-xs font-medium tabular-nums text-[var(--text)]">
              {done}/{total}
            </span>
          </div>
        );
      })}
    </div>
  );
}
