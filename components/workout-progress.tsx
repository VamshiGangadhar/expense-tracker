"use client";

import { useState } from "react";
import WorkoutPersonalRecords from "./workout-personal-records";
import {
  bestSet, describeResult, exerciseKey, formatWorkoutDate, formatWorkoutNumber,
  type BodyMeasurements, type Workout, type WorkoutExercise,
} from "@/lib/workouts";

function MeasurementProgress({ workouts, measurements, onEdit }: {
  workouts: Workout[];
  measurements: BodyMeasurements | null;
  onEdit: () => void;
}) {
  const weighIns = workouts.flatMap(({ _id, date, bodyWeightKg }) =>
    bodyWeightKg == null ? [] : [{ _id, date, weightKg: bodyWeightKg }]);
  const height = measurements?.heightCm;
  const profileWeight = measurements?.bodyWeightKg;
  const bmi = height != null && profileWeight != null ? (profileWeight / (height / 100) ** 2).toFixed(1) : null;
  const [latest, previous] = weighIns;
  const difference = latest && previous ? Number((latest.weightKg - previous.weightKg).toFixed(2)) : null;

  return (
    <section aria-labelledby="measurements-progress" className="space-y-3 border-b pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="measurements-progress" className="text-xl font-semibold text-gray-900 dark:text-slate-100">Body measurements</h2>
        <button type="button" onClick={onEdit} className="min-h-11 rounded px-1 text-sm font-medium text-tracker-deep underline-offset-4 hover:underline dark:text-sky-200">
          Edit measurements
        </button>
      </div>
      {(height != null || profileWeight != null) && (
        <dl className="flex flex-wrap gap-x-7 gap-y-2 text-sm">
          {height != null && <div><dt className="text-gray-600 dark:text-slate-400">Height</dt><dd className="font-semibold">{formatWorkoutNumber(height)} cm</dd></div>}
          {profileWeight != null && (
            <div><dt className="text-gray-600 dark:text-slate-400">Profile weight</dt><dd className="font-semibold">{formatWorkoutNumber(profileWeight)} kg</dd></div>
          )}
          {bmi !== null && <div><dt className="text-gray-600 dark:text-slate-400">BMI</dt><dd className="font-semibold">{bmi}</dd></div>}
        </dl>
      )}
      {latest ? (
        <div className="space-y-1.5">
          <h3 className="text-sm font-medium text-gray-900 dark:text-slate-100">Recent weigh-ins</h3>
          {difference !== null && (
            <p className="text-xs text-gray-600 dark:text-slate-400">
              {difference > 0 ? "+" : ""}{formatWorkoutNumber(difference)} kg since your previous weigh-in
            </p>
          )}
          <ul className="divide-y text-sm">
            {weighIns.slice(0, 4).map((entry) => (
              <li key={entry._id} className="flex items-center justify-between py-1.5">
                <time dateTime={entry.date} className="text-gray-600 dark:text-slate-400">{formatWorkoutDate(entry.date)}</time>
                <span className="font-medium tabular-nums">{formatWorkoutNumber(entry.weightKg)} kg</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-gray-600 dark:text-slate-400">Record a workout weigh-in to see your weight history.</p>
      )}
    </section>
  );
}

export default function WorkoutProgress({ workouts, measurements, onEditMeasurements }: {
  workouts: Workout[];
  measurements: BodyMeasurements | null;
  onEditMeasurements: () => void;
}) {
  const [selection, setSelection] = useState("");
  const options = new Map<string, WorkoutExercise>();
  for (const workout of workouts) {
    for (const exercise of workout.exercises) {
      const key = exerciseKey(exercise);
      if (!options.has(key)) options.set(key, exercise);
    }
  }

  if (!options.size) return (
    <>
      <MeasurementProgress workouts={workouts} measurements={measurements} onEdit={onEditMeasurements} />
      <WorkoutPersonalRecords workouts={workouts} />
      <p className="text-sm text-gray-600 dark:text-slate-400">Log a workout to see progress by exercise.</p>
    </>
  );

  const selectedKey = options.has(selection) ? selection : options.keys().next().value!;
  const selected = options.get(selectedKey)!;
  const samples = workouts.flatMap((workout) => {
    const matches = workout.exercises.filter((exercise) => exerciseKey(exercise) === selectedKey);
    return matches.map((exercise, index) => ({ id: `${workout._id}-${index}`, workout, exercise }));
  });
  const showKg = samples.some(({ exercise }) => exercise.type === "strength" && bestSet(exercise.sets).weightKg > 0);
  const chartUnit = selected.type === "strength" ? (showKg ? "kg" : "reps") : "min";
  const chartRows = samples.slice(0, 8).map((sample) => {
    const { exercise } = sample;
    if (exercise.type === "timed") return { ...sample, amount: exercise.minutes };
    const set = bestSet(exercise.sets);
    return { ...sample, amount: showKg ? set.weightKg : set.reps };
  });
  const longestBar = Math.max(1, ...chartRows.map(({ amount }) => amount));

  return (
    <>
      <MeasurementProgress workouts={workouts} measurements={measurements} onEdit={onEditMeasurements} />
      <WorkoutPersonalRecords workouts={workouts} />
      <section aria-labelledby="exercise-progress" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="exercise-progress" className="text-xl font-semibold text-gray-900 dark:text-slate-100">Exercise history</h2>
          <label className="min-w-0 max-w-full text-sm font-medium text-gray-700 dark:text-slate-300">
            Exercise
            <select value={selectedKey} onChange={(event) => setSelection(event.currentTarget.value)}
              className="mt-1 block min-h-11 max-w-full rounded-md border bg-white px-3 text-base dark:border-slate-700 dark:bg-slate-900">
              {Array.from(options, ([key, exercise]) => (
                <option key={key} value={key}>{exercise.name} · {exercise.type === "strength" ? "Strength" : "Timed"}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="divide-y border-y bg-white dark:divide-slate-800 dark:border-slate-700 dark:bg-slate-900">
          {chartRows.map(({ id, workout, exercise, amount }) => (
            <div key={id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 px-3 py-3 sm:px-4">
              <div className="min-w-0">
                <p className="break-words font-medium text-gray-900 dark:text-slate-100">{workout.name}</p>
                <time dateTime={workout.date} className="text-xs text-gray-600 dark:text-slate-400">{formatWorkoutDate(workout.date)}</time>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold tabular-nums text-tracker-deep">{describeResult(exercise)}</p>
                {exercise.type === "strength" && (
                  <p className="text-xs text-gray-600 dark:text-slate-400">
                    {exercise.sets.length} {exercise.sets.length === 1 ? "set" : "sets"}
                    {exercise.sets.some(({ weightKg }) => weightKg > 0) &&
                      ` · ${formatWorkoutNumber(exercise.sets.reduce((sum, set) => sum + set.reps * set.weightKg, 0))} kg volume`}
                  </p>
                )}
                {exercise.type === "strength" && workout.bodyWeightKg != null && bestSet(exercise.sets).weightKg > 0 && (
                  <p className="text-xs text-gray-600 dark:text-slate-400">
                    {formatWorkoutNumber(bestSet(exercise.sets).weightKg / workout.bodyWeightKg)}× body weight
                  </p>
                )}
              </div>
              <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-tracker-mist"
                role="img" aria-label={`${formatWorkoutNumber(amount)} ${chartUnit}`}>
                <div className="h-full rounded-full bg-tracker-blue motion-safe:transition-[width] motion-safe:duration-300"
                  style={{ width: `${(amount / longestBar) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-600 dark:text-slate-400">
          {selected.type === "strength"
            ? showKg ? "Bars show the heaviest load per entry." : "Bars show the most reps in one set."
            : "Bars show time. Distance appears when recorded."}
        </p>
      </section>
    </>
  );
}
