import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const STATE_FILTERS = new Set(["done", "skipped", "todo", "starred"]);
const EMPTY_PROGRESS = {};
function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function safeLocalStorageGet(key, fallback = "") {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function getStorageKey(prefix, name) {
  return `${prefix}-${name}`;
}

export default function useProblemTree({
  data,
  progress,
  getState,
  update,
  enabled = true,
  randomQuestionScope = null,
  storagePrefix = "momentum:learning",
  starredOverride = null,
  notesOverride = null,
  onStarChange = null,
  onSaveNote = null,
}) {
  const [search, setSearch] = useState(() =>
    safeLocalStorageGet(getStorageKey(storagePrefix, "search"), ""),
  );
  const [expandedSteps, setExpandedSteps] = useState(() => {
    try {
      const stored = localStorage.getItem(getStorageKey(storagePrefix, "expanded-steps"));
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
      return new Set();
    }
  });
  const [expandedSubs, setExpandedSubs] = useState(() => {
    try {
      const stored = localStorage.getItem(getStorageKey(storagePrefix, "expanded-subs"));
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
      return new Set();
    }
  });
  const [hideSkipped, setHideSkipped] = useState(() => {
    try {
      return localStorage.getItem(getStorageKey(storagePrefix, "hide-skipped")) === "true";
    } catch {
      return false;
    }
  });
  const [activeFilter, setActiveFilter] = useState(() =>
    safeLocalStorageGet(getStorageKey(storagePrefix, "filter"), "all"),
  );
  const [localStarred, setLocalStarred] = useState(() => {
    try {
      const stored = localStorage.getItem(getStorageKey(storagePrefix, "starred"));
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
      return new Set();
    }
  });
  const [localNotes, setLocalNotes] = useState(() => {
    try {
      const stored = JSON.parse(
        localStorage.getItem(getStorageKey(storagePrefix, "notes")) || "{}",
      );
      return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
    } catch {
      return {};
    }
  });
  const [notesProblemId, setNotesProblemId] = useState(null);
  const starred = starredOverride instanceof Set ? starredOverride : localStarred;
  const notes = isRecord(notesOverride) ? notesOverride : localNotes;
  const [randomQuestion, setRandomQuestion] = useState(null);
  const randomQuestionExpansionRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        getStorageKey(storagePrefix, "expanded-steps"),
        JSON.stringify([...expandedSteps]),
      );
    } catch {
      // ignore quota errors
    }
  }, [expandedSteps, storagePrefix]);
  useEffect(() => {
    try {
      localStorage.setItem(
        getStorageKey(storagePrefix, "expanded-subs"),
        JSON.stringify([...expandedSubs]),
      );
    } catch {
      // ignore quota errors
    }
  }, [expandedSubs, storagePrefix]);
  useEffect(() => {
    try {
      localStorage.setItem(getStorageKey(storagePrefix, "hide-skipped"), String(hideSkipped));
    } catch {
      // ignore quota errors
    }
  }, [hideSkipped, storagePrefix]);
  useEffect(() => {
    try {
      localStorage.setItem(getStorageKey(storagePrefix, "filter"), activeFilter);
    } catch {
      // ignore quota errors
    }
  }, [activeFilter, storagePrefix]);
  useEffect(() => {
    try {
      localStorage.setItem(getStorageKey(storagePrefix, "search"), search);
    } catch {
      // ignore quota errors
    }
  }, [search, storagePrefix]);
  useEffect(() => {
    if (starredOverride instanceof Set) return;
    try {
      localStorage.setItem(
        getStorageKey(storagePrefix, "starred"),
        JSON.stringify([...starred]),
      );
    } catch {
      // ignore quota errors
    }
  }, [starred, starredOverride, storagePrefix]);
  useEffect(() => {
    if (isRecord(notesOverride)) return;
    try {
      localStorage.setItem(getStorageKey(storagePrefix, "notes"), JSON.stringify(notes));
    } catch {
      // ignore quota errors
    }
  }, [notes, notesOverride, storagePrefix]);

  const sheetProblems = useMemo(
    () =>
      enabled
        ? data.steps.flatMap((step) =>
            step.subsections.flatMap((subsection) => subsection.problems),
          )
        : [],
    [data.steps, enabled],
  );
  const totalProblems = useMemo(
    () =>
      enabled
        ? data.steps.reduce(
            (sum, step) =>
              sum +
              step.subsections.reduce(
                (subsectionTotal, subsection) => subsectionTotal + subsection.problems.length,
                0,
              ),
            0,
          )
        : 0,
    [data.steps, enabled],
  );
  const { doneCount, skippedCount } = useMemo(
    () =>
      sheetProblems.reduce(
        (counts, problem) => {
          if (progress[problem.id] === "done") counts.doneCount += 1;
          else if (progress[problem.id] === "skipped") counts.skippedCount += 1;
          return counts;
        },
        { doneCount: 0, skippedCount: 0 },
      ),
    [progress, sheetProblems],
  );
  const todoCount = totalProblems - doneCount - skippedCount;
  const starredCount = useMemo(
    () => sheetProblems.filter((problem) => starred.has(problem.id)).length,
    [sheetProblems, starred],
  );
  const problemMap = useMemo(
    () => new Map(sheetProblems.map((problem) => [problem.id, problem])),
    [sheetProblems],
  );
  const filterByState = hideSkipped || STATE_FILTERS.has(activeFilter);
  const filterProgress = filterByState ? progress : EMPTY_PROGRESS;

  const progressState = useCallback(
    (id) => {
      const problem = problemMap.get(id);
      if (!problem) return "todo";
      return getState(id);
    },
    [getState, problemMap],
  );
  const progressStateRef = useRef(progressState);
  progressStateRef.current = progressState;

  const handleToggle = useCallback(
    (id) => {
      const current = progressStateRef.current(id);
      update(id, current === "done" ? "todo" : "done");
    },
    [update],
  );
  const handleSkip = useCallback(
    (id) => {
      const current = progressStateRef.current(id);
      update(id, current === "skipped" ? "todo" : "skipped");
    },
    [update],
  );
  const handleStar = useCallback((id) => {
    if (onStarChange) {
      onStarChange(id);
      return;
    }
    setLocalStarred((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, [onStarChange]);
  const openNotes = useCallback((id) => setNotesProblemId(id), []);
  const closeNotes = useCallback(() => setNotesProblemId(null), []);
  const saveNote = useCallback(
    (id, value) => {
      if (onSaveNote) {
        onSaveNote(id, value);
        return;
      }
      setLocalNotes((current) => {
        const next = { ...current };
        if (value.trim()) next[id] = value;
        else delete next[id];
        return next;
      });
    },
    [onSaveNote],
  );
  const toggleStep = useCallback((id) => {
    setExpandedSteps((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const toggleSub = useCallback((id) => {
    setExpandedSubs((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const expandAll = useCallback(() => {
    const allSteps = new Set(data.steps.map((step) => step.id));
    const allSubsections = new Set(
      data.steps.flatMap((step) => step.subsections.map((subsection) => subsection.id)),
    );
    randomQuestionExpansionRef.current = null;
    setRandomQuestion(null);
    setExpandedSteps(allSteps);
    setExpandedSubs(allSubsections);
  }, [data]);
  const collapseAll = useCallback(() => {
    randomQuestionExpansionRef.current = null;
    setRandomQuestion(null);
    setExpandedSteps(new Set());
    setExpandedSubs(new Set());
  }, []);

  const matchingSteps = useMemo(() => {
    if (!enabled) return [];
    const query = search.trim().toLowerCase();
    if (!query && !filterByState) return data.steps;

    return data.steps
      .map((step) => {
        const subsections = step.subsections
          .map((subsection) => {
            const problems = subsection.problems.filter((problem) => {
              const state = filterProgress[problem.id] || "todo";
              return (
                (!query || problem.title.toLowerCase().includes(query)) &&
                (!hideSkipped || state !== "skipped") &&
                (activeFilter !== "starred" || starred.has(problem.id)) &&
                (activeFilter === "all" ||
                  activeFilter === "starred" ||
                  !["done", "skipped", "todo", "starred"].includes(activeFilter) ||
                  state === activeFilter)
              );
            });
            return { ...subsection, problems };
          })
          .filter((subsection) => subsection.problems.length > 0);
        return { ...step, subsections };
      })
      .filter((step) => step.subsections.length > 0);
  }, [activeFilter, data, enabled, filterByState, filterProgress, hideSkipped, search, starred]);

  const randomQuestionActive = Boolean(
    randomQuestionScope &&
    randomQuestion?.scope === randomQuestionScope &&
    matchingSteps.some((step) =>
      step.subsections.some((subsection) =>
        subsection.problems.some((problem) => problem.id === randomQuestion.problemId),
      ),
    ),
  );
  const randomQuestionAvailable = matchingSteps.some((step) =>
    step.subsections.some((subsection) => subsection.problems.length > 0),
  );
  const suggestRandomQuestion = useCallback(() => {
    if (!randomQuestionScope) return;

    const candidates = matchingSteps.flatMap((step) =>
      step.subsections.flatMap((subsection) =>
        subsection.problems.map((problem) => ({
          problemId: problem.id,
          stepId: step.id,
          subsectionId: subsection.id,
        })),
      ),
    );
    if (candidates.length === 0) return;

    const alreadyRandomizing = randomQuestion?.scope === randomQuestionScope;
    if (!alreadyRandomizing) {
      randomQuestionExpansionRef.current = {
        scope: randomQuestionScope,
        expandedSteps: new Set(expandedSteps),
        expandedSubs: new Set(expandedSubs),
      };
    }

    const availableCandidates =
      randomQuestionActive && candidates.length > 1
        ? candidates.filter((candidate) => candidate.problemId !== randomQuestion.problemId)
        : candidates;
    const selected = availableCandidates[Math.floor(Math.random() * availableCandidates.length)];
    setRandomQuestion({ scope: randomQuestionScope, problemId: selected.problemId });
    setExpandedSteps(new Set([selected.stepId]));
    setExpandedSubs(new Set([selected.subsectionId]));
  }, [
    expandedSteps,
    expandedSubs,
    matchingSteps,
    randomQuestion,
    randomQuestionActive,
    randomQuestionScope,
  ]);
  const clearRandomQuestion = useCallback(() => {
    const previousExpansion = randomQuestionExpansionRef.current;
    if (previousExpansion?.scope === randomQuestionScope) {
      setExpandedSteps(previousExpansion.expandedSteps);
      setExpandedSubs(previousExpansion.expandedSubs);
    }
    randomQuestionExpansionRef.current = null;
    setRandomQuestion(null);
  }, [randomQuestionScope]);

  const filteredSteps = useMemo(() => {
    if (!randomQuestionActive) return matchingSteps;
    return matchingSteps
      .map((step) => {
        const subsections = step.subsections
          .map((subsection) => ({
            ...subsection,
            problems: subsection.problems.filter(
              (problem) => problem.id === randomQuestion.problemId,
            ),
          }))
          .filter((subsection) => subsection.problems.length > 0);
        return { ...step, subsections };
      })
      .filter((step) => step.subsections.length > 0);
  }, [matchingSteps, randomQuestion, randomQuestionActive]);

  const chipActive = (type) =>
    (type === "skip-visibility" ? hideSkipped : activeFilter === type)
      ? "tracker-filter-chip-active"
      : "tracker-filter-chip-inactive";

  return {
    search,
    setSearch,
    expandedSteps,
    expandedSubs,
    hideSkipped,
    setHideSkipped,
    activeFilter,
    setActiveFilter,
    totalProblems,
    sheetProblems,
    doneCount,
    skippedCount,
    todoCount,
    starredCount,
    starred,
    notes,
    notesProblemId,
    openNotes,
    closeNotes,
    saveNote,
    handleStar,
    progressState,
    handleToggle,
    handleSkip,
    toggleStep,
    toggleSub,
    expandAll,
    collapseAll,
    filteredSteps,
    randomQuestionActive,
    randomQuestionAvailable,
    suggestRandomQuestion,
    clearRandomQuestion,
    chipActive,
  };
}
