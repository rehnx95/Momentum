import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";

export default function ProblemNotesDialog({ problem, value = "", onSave, onClose }) {
  const [draft, setDraft] = useState(value);
  const dialogRef = useRef(null);

  useLayoutEffect(() => {
    const previous = document.activeElement;
    dialogRef.current?.querySelector("textarea")?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!problem) return null;

  return (
    <div
      className="app-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="problem-notes-title"
        className="app-dialog problem-notes-dialog"
        tabIndex={-1}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="problem-notes-title" className="min-w-0 truncate">
            Notes: {problem.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notes"
            className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-rowHover hover:text-text"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={10000}
          aria-label={`Notes for ${problem.title}`}
          placeholder="Start writing"
          className="problem-notes-textarea mt-4 min-h-[13rem] w-full resize-y rounded-md border border-subtle bg-panel p-3 text-sm text-text outline-none placeholder:text-muted focus:border-accent"
        />
        <div className="mt-2 flex items-center justify-between gap-3 text-xs text-muted tabular-nums">
          <span>{draft.length.toLocaleString()} / 10,000 characters</span>
          <div className="flex gap-2">
            <button type="button" className="app-dialog-cancel" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="app-dialog-confirm"
              onClick={() => onSave(problem.id, draft)}
            >
              Save
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
