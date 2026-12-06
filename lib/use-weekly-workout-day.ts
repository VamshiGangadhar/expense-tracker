"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import API_CONFIG from "@/lib/api-config";
import { emptyDay, sessionProgress, type DayProgress, type PlanDay, type PlannedSession } from "./weekly-workouts";

type Pending = { revision: number; progress: DayProgress };
type State = Pending & { dirty: boolean; conflict?: PlannedSession | null };

function sameProgress(left: DayProgress, right: DayProgress) {
  return JSON.stringify(sessionProgress(left)) === JSON.stringify(sessionProgress(right));
}

function restore(key: string, session: PlannedSession | undefined, day: PlanDay): State {
  const revision = session?.revision ?? 0;
  const progress = session ? sessionProgress(session) : emptyDay(day);
  try {
    const value = sessionStorage.getItem(key);
    const pending: Pending | null = value ? JSON.parse(value) : null;
    if (pending && Number.isInteger(pending.revision) && Array.isArray(pending.progress?.slots) &&
        pending.progress.slots.length === day.slots.length && !sameProgress(pending.progress, progress)) {
      return { ...pending, dirty: true, conflict: pending.revision === revision ? undefined : session ?? null };
    }
  } catch {
    // A previous draft is optional.
  }
  return { revision, progress, dirty: false };
}

export function useWeeklyWorkoutDay(
  key: string,
  date: string,
  day: PlanDay,
  session: PlannedSession | undefined,
  onSaved: (session: PlannedSession) => void,
) {
  const [state, setState] = useState(() => restore(key, session, day));
  const [status, setStatus] = useState<"idle" | "syncing" | "saved" | "error">("idle");
  const current = useRef(state);
  const mounted = useRef(false);
  const storedCopy = useRef<string | null>(null);

  useEffect(() => {
    mounted.current = true;
    try { storedCopy.current = sessionStorage.getItem(key); } catch { /* Storage is optional. */ }
    return () => { mounted.current = false; };
  }, [key]);

  const apply = useCallback((next: State) => {
    current.current = next;
    if (mounted.current) setState(next);
    try {
      if (!mounted.current && sessionStorage.getItem(key) !== storedCopy.current) return;
      storedCopy.current = next.dirty ? JSON.stringify({ revision: next.revision, progress: next.progress }) : null;
      if (storedCopy.current !== null) sessionStorage.setItem(key, storedCopy.current);
      else sessionStorage.removeItem(key);
    } catch {
      // Remote persistence remains available when browser storage is disabled.
    }
  }, [key]);

  useEffect(() => {
    if (!state.dirty || state.conflict !== undefined || status === "syncing" || status === "error") return;

    const timer = window.setTimeout(async () => {
      const submitted = current.current;
      setStatus("syncing");
      function acknowledge(saved: PlannedSession) {
        const latest = current.current;
        const caughtUp = latest.progress === submitted.progress || sameProgress(latest.progress, saved);
        apply({
          revision: saved.revision,
          progress: caughtUp ? sessionProgress(saved) : latest.progress,
          dirty: !caughtUp,
        });
        onSaved(saved);
        if (mounted.current) setStatus("saved");
      }

      try {
        const { data } = await axios.put<PlannedSession>(`${API_CONFIG.BASE_URL}/api/workouts/schedule/${date}`, {
          revision: submitted.revision,
          ...submitted.progress,
        }, {
          headers: { Authorization: `Bearer ${localStorage.getItem("expense_tracker_token")}` },
          timeout: 15000,
        });
        acknowledge(data);
      } catch (error) {
        if (axios.isAxiosError<{ current: PlannedSession | null }>(error) && error.response?.status === 409) {
          const saved = error.response.data.current;
          if (saved && sameProgress(submitted.progress, saved)) {
            acknowledge(saved);
            return;
          }
          apply({ ...current.current, conflict: saved ?? null });
        }
        if (mounted.current) setStatus("error");
      }
    }, 550);
    return () => window.clearTimeout(timer);
  }, [apply, date, onSaved, state, status]);

  function update(progress: DayProgress) {
    apply({ ...current.current, progress, dirty: true });
    setStatus((previous) => previous === "syncing" ? previous : "idle");
  }

  function resolveConflict(keepEdits: boolean) {
    const latest = current.current;
    const remote = latest.conflict;
    if (remote === undefined) return;
    apply({
      revision: remote?.revision ?? 0,
      progress: keepEdits ? latest.progress : remote ? sessionProgress(remote) : emptyDay(day),
      dirty: keepEdits,
    });
    if (remote) onSaved(remote);
    setStatus("idle");
  }

  return {
    progress: state.progress,
    dirty: state.dirty,
    conflict: state.conflict,
    status,
    update,
    resolveConflict,
    retry: () => setStatus("idle"),
  };
}
