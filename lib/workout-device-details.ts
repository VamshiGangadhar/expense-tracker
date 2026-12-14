import type { DayProgress, PlannedSet, WeeklyPlan, PlanDay } from "./weekly-workouts";
import { exerciseKey, type Workout, type WorkoutExercise } from "./workouts";

type ExerciseDetails = { exercise: string; extraSets: PlannedSet[]; setTimes: Record<number, number> };
type Rest = { slotIndex: number; setIndex: number; endsAt: number };
type WorkoutRecord = { workout: Workout; extras: WorkoutExercise[] };

export type WorkoutDeviceDetails = {
  slots: Record<number, ExerciseDetails>;
  startedAt: number | null;
  elapsedMs: number;
  rest: Rest | null;
  finishedOnDevice: boolean;
  record: WorkoutRecord | null;
};

const empty: WorkoutDeviceDetails = {
  slots: {}, startedAt: null, elapsedMs: 0, rest: null, finishedOnDevice: false, record: null,
};

function accountPrefix(accountId: string) {
  return `my-tracker:workout:${accountId}:`;
}

export function workoutDeviceKey(accountId: string, planId: string, date: string) {
  return `${accountPrefix(accountId)}${planId}:${date}`;
}

export function readWorkoutDetails(key: string): WorkoutDeviceDetails {
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(key) ?? "{}") };
  } catch {
    return empty;
  }
}

export function exerciseDetails(details: WorkoutDeviceDetails, slotIndex: number, exercise: string): ExerciseDetails {
  const entry = details.slots[slotIndex];
  return entry?.exercise === exercise ? entry : { exercise, extraSets: [], setTimes: {} };
}

export function checkedExtraSets(details: WorkoutDeviceDetails, progress: DayProgress) {
  return progress.slots.reduce((count, slot, index) =>
    count + exerciseDetails(details, index, slot.exercise).extraSets.filter(({ checked }) => checked).length, 0);
}

export function elapsedWorkoutMs(details: Pick<WorkoutDeviceDetails, "startedAt" | "elapsedMs">, now: number) {
  return details.elapsedMs + (details.startedAt === null ? 0 : Math.max(0, now - details.startedAt));
}

export function formatWorkoutTimer(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = String(seconds % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${remainder}` : `${minutes}:${remainder}`;
}

export function setIntervals(sets: PlannedSet[], setTimes: Record<number, number>) {
  const individual = sets.flatMap(({ checked }, index) =>
    checked && setTimes[index] != null ? [{ index, time: setTimes[index] }] : []
  ).sort((a, b) => a.time - b.time);
  return Object.fromEntries(individual.slice(1).map(({ index, time }, previous) =>
    [index, Math.floor((time - individual[previous].time) / 1000)]
  )) as Partial<Record<number, number>>;
}

function addExercises(existing: WorkoutExercise[], additions: WorkoutExercise[]) {
  const result = [...existing];
  for (const added of additions) {
    const index = result.findIndex((exercise) => exerciseKey(exercise) === exerciseKey(added));
    const prior = result[index];
    if (prior?.type === "strength" && added.type === "strength") {
      result[index] = { ...prior, sets: [...prior.sets, ...added.sets] };
    } else if (prior?.type === "timed" && added.type === "timed") {
      result[index] = { ...prior, minutes: prior.minutes + added.minutes,
        timedSetsSeconds: [...(prior.timedSetsSeconds ?? []), ...(added.timedSetsSeconds ?? [])] };
    } else {
      result.push(added);
    }
  }
  return result;
}

export function deviceWorkoutRecord(
  key: string, date: string, plan: WeeklyPlan, day: PlanDay, progress: DayProgress, details: WorkoutDeviceDetails,
): WorkoutRecord {
  function exercises(extra: boolean) {
    return progress.slots.flatMap((slot, index): WorkoutExercise[] => {
      const selected = extra ? exerciseDetails(details, index, slot.exercise).extraSets : slot.sets;
      const sets = selected.filter(({ checked, count }) => checked && count != null && count > 0);
      if (!sets.length) return [];
      const name = plan.catalog[slot.exercise].name;
      const unit = day.slots[index].unit;
      if (unit === "reps") {
        return [{ type: "strength", name, sets: sets.map(({ count, weightKg }) => ({ reps: count!, weightKg: weightKg ?? 0 })) }];
      }
      const timedSetsSeconds = sets.map(({ count }) => count! * (unit === "minutes" ? 60 : 1));
      return [{ type: "timed", name, timedSetsSeconds, distanceKm: null,
        minutes: timedSetsSeconds.reduce((total, seconds) => total + seconds, 0) / 60 }];
    });
  }
  const extras = exercises(true);
  const regular = exercises(false);
  if (progress.cardioMinutes !== null) {
    regular.push({ type: "timed", name: "Optional cardio", minutes: progress.cardioMinutes, distanceKm: null });
  }
  return {
    extras,
    workout: {
      _id: key, date, name: day.title, weeklyPlan: { id: plan.id }, notes: "",
      bodyWeightKg: progress.bodyWeightKg, durationMinutes: details.elapsedMs > 0 ? details.elapsedMs / 60_000 : null,
      exercises: addExercises(regular, extras),
    },
  };
}

export function readDeviceWorkoutRecords(accountId: string | null) {
  const records = new Map<string, WorkoutRecord>();
  if (!accountId) return records;
  const prefix = accountPrefix(accountId);
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(prefix)) continue;
      const { record } = readWorkoutDetails(key);
      if (record) records.set(key, record);
    }
  } catch {
    return records;
  }
  return records;
}

export function withDeviceWorkouts(accountId: string | null, remote: Workout[], deviceRecords: ReadonlyMap<string, WorkoutRecord>) {
  if (!accountId) return remote;
  const records = new Map(deviceRecords);

  const merged = remote.map((workout) => {
    if (!workout.weeklyPlan) return workout;
    const key = workoutDeviceKey(accountId, workout.weeklyPlan.id, workout.date);
    const record = records.get(key);
    if (!record) return workout;
    records.delete(key);
    return {
      ...workout,
      durationMinutes: record.workout.durationMinutes ?? workout.durationMinutes,
      exercises: addExercises(workout.exercises, record.extras),
    };
  });

  return [...merged, ...Array.from(records.values(), ({ workout }) => workout)]
    .sort((left, right) => right.date.localeCompare(left.date) || right._id.localeCompare(left._id));
}
