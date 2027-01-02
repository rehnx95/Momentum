import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../../../shared/lib/supabase";
import { readUserDataCache, writeUserDataCache } from "../../../shared/lib/userDataCache";
import { getOfflineMutations } from "../../../shared/lib/offlineMutationStore";
import { queueOfflineMutation, syncOfflineMutations } from "../../../shared/lib/offlineSync";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readCachedMetadata(userId) {
  if (!userId) return null;
  const cached = readUserDataCache(userId, "problem_metadata");
  return isRecord(cached?.starred) && isRecord(cached?.notes) ? cached : null;
}

export default function useProblemMetadata(user) {
  const userId = user?.id;
  const [initialCache] = useState(() => ({
    userId,
    data: readCachedMetadata(userId),
  }));
  const cached = initialCache.userId === userId ? initialCache.data : null;
  const [starred, setStarred] = useState(() => new Set(Object.keys(cached?.starred || {})));
  const [notes, setNotes] = useState(() => cached?.notes || {});
  const [error, setError] = useState("");
  const starredRef = useRef(starred);
  const notesRef = useRef(notes);
  const writeQueue = useRef(Promise.resolve());

  const replaceStarred = useCallback((next) => {
    starredRef.current = next;
    setStarred(next);
  }, []);
  const replaceNotes = useCallback((next) => {
    notesRef.current = next;
    setNotes(next);
  }, []);

  const cacheMetadata = useCallback(
    (nextStarred, nextNotes) => {
      if (!userId) return;
      const starredMap = {};
      for (const id of nextStarred) starredMap[id] = true;
      writeUserDataCache(userId, "problem_metadata", {
        starred: starredMap,
        notes: nextNotes,
      });
    },
    [userId],
  );

  useEffect(() => {
    if (!userId || !supabase) {
      replaceStarred(new Set());
      replaceNotes({});
      return undefined;
    }

    let active = true;
    const loadMetadata = async () => {
      try {
        if (typeof navigator === "undefined" || navigator.onLine !== false) {
          const migrationSync = await syncOfflineMutations(userId);
          if (!migrationSync.failures.length) {
            localStorage.removeItem("momentum:learning-starred");
            localStorage.removeItem("momentum:learning-notes");
          }
        }
        const result = await supabase
          .from("problem_metadata")
          .select("problem_id, is_starred, notes")
          .eq("user_id", userId);
        if (result.error) throw result.error;
        if (!active) return;

        const nextStarred = new Set();
        const nextNotes = {};
        for (const row of result.data || []) {
          if (row.is_starred) nextStarred.add(row.problem_id);
          if (typeof row.notes === "string" && row.notes.trim()) nextNotes[row.problem_id] = row.notes;
        }

        try {
          const legacyStarred = new Set(
            JSON.parse(localStorage.getItem("momentum:learning-starred") || "[]"),
          );
          const legacyNotes = JSON.parse(
            localStorage.getItem("momentum:learning-notes") || "{}",
          );
          for (const problemId of legacyStarred) {
            nextStarred.add(problemId);
          }
          if (isRecord(legacyNotes)) {
            for (const [problemId, note] of Object.entries(legacyNotes)) {
              if (typeof note === "string" && note.trim()) nextNotes[problemId] = note;
            }
          }
          for (const problemId of nextStarred) {
            if (legacyStarred.has(problemId) || legacyNotes?.[problemId]) {
              await queueOfflineMutation({
                userId,
                type: "problem-metadata",
                entityId: problemId,
                payload: {
                  operation: "upsert",
                  row: {
                    user_id: userId,
                    problem_id: problemId,
                    is_starred: nextStarred.has(problemId),
                    notes: nextNotes[problemId] || "",
                    updated_at: new Date().toISOString(),
                  },
                },
              });
            }
          }
          await syncOfflineMutations(userId);
        } catch (migrationError) {
          console.warn("Could not migrate legacy problem metadata:", migrationError);
        }

        const pending = await getOfflineMutations(userId);
        for (const mutation of pending) {
          if (mutation.type !== "problem-metadata") continue;
          const row = mutation.payload?.row;
          if (!row?.problem_id) continue;
          if (mutation.payload.operation === "delete") {
            nextStarred.delete(row.problem_id);
            delete nextNotes[row.problem_id];
          } else {
            if (row.is_starred) nextStarred.add(row.problem_id);
            else nextStarred.delete(row.problem_id);
            if (typeof row.notes === "string" && row.notes.trim()) nextNotes[row.problem_id] = row.notes;
            else delete nextNotes[row.problem_id];
          }
        }

        replaceStarred(nextStarred);
        replaceNotes(nextNotes);
        cacheMetadata(nextStarred, nextNotes);
        setError("");
      } catch (loadError) {
        if (!active) return;
        console.error("Failed to load problem metadata:", loadError);
        setError("Could not load starred questions and notes from the cloud.");
      }
    };
    void loadMetadata();
    return () => {
      active = false;
    };
  }, [cacheMetadata, replaceNotes, replaceStarred, userId]);

  const save = useCallback(
    async (problemId, isStarred, note) => {
      if (!userId) return;
      const now = new Date().toISOString();
      const nextStarred = new Set(starredRef.current);
      const nextNotes = { ...notesRef.current };
      if (isStarred) nextStarred.add(problemId);
      else nextStarred.delete(problemId);
      if (typeof note === "string" && note.trim()) nextNotes[problemId] = note;
      else delete nextNotes[problemId];
      replaceStarred(nextStarred);
      replaceNotes(nextNotes);
      cacheMetadata(nextStarred, nextNotes);

      const row = {
        user_id: userId,
        problem_id: problemId,
        is_starred: isStarred,
        notes: typeof note === "string" ? note : "",
        updated_at: now,
      };
      const operation =
        isStarred || (typeof note === "string" && note.trim()) ? "upsert" : "delete";
      const runSave = async () => {
        await queueOfflineMutation({
          userId,
          type: "problem-metadata",
          entityId: problemId,
          payload: { operation, row },
        });
        const syncResult = await syncOfflineMutations(userId);
        const failure = syncResult.failures.find(
          (item) => item.key === `${userId}:problem-metadata:${problemId}` && !item.retryable,
        );
        setError(
          failure
            ? "Your starred questions and notes are saved on this device but could not sync."
            : "",
        );
      };
      const write = writeQueue.current.then(runSave, runSave);
      writeQueue.current = write.catch((saveError) => {
        console.error("Failed to save problem metadata:", saveError);
        setError("Could not save starred questions and notes.");
      });
    },
    [cacheMetadata, replaceNotes, replaceStarred, userId],
  );

  const toggleStar = useCallback(
    (problemId) => {
      const next = !starredRef.current.has(problemId);
      return save(problemId, next, notesRef.current[problemId] || "");
    },
    [save],
  );

  const saveNote = useCallback(
    (problemId, note) =>
      save(problemId, starredRef.current.has(problemId), note),
    [save],
  );

  return { starred, notes, error, toggleStar, saveNote };
}
