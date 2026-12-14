"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { ChevronDown, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import API_CONFIG from "@/lib/api-config";
import { bestSet, exerciseKey, formatWorkoutDate, formatWorkoutSet, type Workout } from "@/lib/workouts";
import type { PersonalRecord } from "@/lib/weekly-workouts";

export default function WorkoutPersonalRecords({ workouts }: { workouts: Workout[] }) {
  const [records, setRecords] = useState<PersonalRecord[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    axios.get<PersonalRecord[]>(`${API_CONFIG.BASE_URL}/api/workouts/records`, {
      headers: { Authorization: `Bearer ${localStorage.getItem("expense_tracker_token")}` },
      timeout: 15000, signal: controller.signal,
    }).then(({ data }) => {
      if (!controller.signal.aborted) setRecords(data);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [attempt]);

  const best = new Map((records ?? []).map((record) => [exerciseKey({ type: "strength", name: record.name }), record]));
  for (const workout of workouts) {
    for (const exercise of workout.exercises) {
      if (exercise.type !== "strength" || !exercise.sets.length) continue;
      const key = exerciseKey(exercise);
      const set = bestSet(exercise.sets);
      const prior = best.get(key);
      if (!prior || set.weightKg > prior.set.weightKg || (set.weightKg === prior.set.weightKg &&
          (set.reps > prior.set.reps || (set.reps === prior.set.reps && workout.date > prior.date)))) {
        best.set(key, { name: exercise.name, date: workout.date, set });
      }
    }
  }
  const results = Array.from(best.values()).sort((left, right) => left.name.localeCompare(right.name));

  return (
    <details className="group rounded-xl border border-gray-200 bg-white px-3 dark:border-slate-700 dark:bg-slate-900 sm:px-4">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
        <Trophy aria-hidden="true" className="size-4" /> Personal records
        <ChevronDown aria-hidden="true" className="ml-auto size-4 group-open:rotate-180 motion-safe:transition-transform" />
      </summary>
      {error && (
        <div className="flex flex-wrap items-center gap-2 pb-3">
          <p role="alert" className="text-sm text-red-700 dark:text-red-300">Could not load your personal records.</p>
          <Button type="button" variant="outline" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>
        </div>
      )}
      {results.length === 0 && !error && (records === null
        ? <p role="status" className="pb-3 text-sm">Loading records…</p>
        : <p className="pb-3 text-sm text-gray-600 dark:text-slate-400">Finish a strength workout to see your best sets.</p>)}
      {results.length > 0 && (
        <ul className="divide-y border-t text-sm dark:divide-slate-800 dark:border-slate-800">
          {results.map(({ name, date, set }) => (
            <li key={name} className="flex flex-wrap items-center justify-between gap-1 py-2.5">
              <div><p className="font-medium">{name}</p><time dateTime={date} className="text-xs text-gray-600 dark:text-slate-400">{formatWorkoutDate(date)}</time></div>
              <p className="font-semibold tabular-nums text-tracker-deep dark:text-sky-200">{formatWorkoutSet(set)}</p>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
