import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import API_CONFIG from "./api-config";
import type { PlannedSet, PlanSlot } from "./weekly-workouts";
import {
  bestSet, exerciseKey, formatWorkoutNumber, type Workout, type WorkoutExercise, type WorkoutSet,
} from "./workouts";

export type BestEffort = { set: WorkoutSet } | { seconds: number };
export type PersonalRecord = BestEffort & { name: string; date: string };
export type WorkoutRecords = {
  best: ReadonlyMap<string, PersonalRecord>;
  loaded: boolean;
  failed: boolean;
  refresh: () => void;
};

function bestEffort(exercise: WorkoutExercise): BestEffort | null {
  if (exercise.type === "strength") return exercise.sets.length ? { set: bestSet(exercise.sets) } : null;
  const seconds = exercise.timedSetsSeconds?.length ? Math.max(...exercise.timedSetsSeconds) : exercise.minutes * 60;
  return seconds > 0 ? { seconds } : null;
}

export function bestCheckedEffort(sets: PlannedSet[], unit: PlanSlot["unit"]): BestEffort | null {
  const done = sets.flatMap(({ checked, count, weightKg }) =>
    checked && count ? [{ reps: count, weightKg: weightKg ?? 0 }] : []);
  if (!done.length) return null;
  if (unit === "reps") return { set: bestSet(done) };
  return { seconds: Math.max(...done.map(({ reps }) => reps)) * (unit === "minutes" ? 60 : 1) };
}

// Positive when left is the better effort. Load counts first, then reps.
export function compareEfforts(left: BestEffort, right: BestEffort) {
  if ("set" in left && "set" in right) {
    return left.set.weightKg - right.set.weightKg || left.set.reps - right.set.reps;
  }
  return "seconds" in left && "seconds" in right ? left.seconds - right.seconds : 0;
}

export function formatEffort(effort: BestEffort) {
  if ("set" in effort) {
    const { reps, weightKg } = effort.set;
    return weightKg > 0 ? `${formatWorkoutNumber(weightKg)} kg × ${reps}` : `${reps} reps`;
  }
  return effort.seconds < 120 ? `${formatWorkoutNumber(effort.seconds)} sec` : `${formatWorkoutNumber(effort.seconds / 60)} min`;
}

// The server covers the full history. Loaded workouts add sets stored only on this device.
export function useWorkoutRecords(workouts: Workout[], version: number): WorkoutRecords {
  const [saved, setSaved] = useState<PersonalRecord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    axios.get<PersonalRecord[]>(`${API_CONFIG.BASE_URL}/api/workouts/records`, {
      params: { timed: 1 },
      headers: { Authorization: `Bearer ${localStorage.getItem("expense_tracker_token")}` },
      timeout: 15000, signal: controller.signal,
    }).then(({ data }) => {
      if (!controller.signal.aborted) setSaved(data);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [attempt, version]);

  const best = useMemo(() => {
    const records = new Map((saved ?? []).map((record) =>
      [exerciseKey({ type: "set" in record ? "strength" : "timed", name: record.name }), record]));
    for (const { date, exercises } of workouts) {
      for (const exercise of exercises) {
        const effort = bestEffort(exercise);
        if (!effort) continue;
        const key = exerciseKey(exercise);
        const prior = records.get(key);
        const gain = prior ? compareEfforts(effort, prior) : 1;
        if (!prior || gain > 0 || (gain === 0 && date < prior.date)) records.set(key, { ...effort, name: exercise.name, date });
      }
    }
    return records;
  }, [saved, workouts]);

  const refresh = useCallback(() => setAttempt((value) => value + 1), []);
  return { best, loaded: saved !== null, failed, refresh };
}
