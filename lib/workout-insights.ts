import { exerciseDetails, readWorkoutDetails, workoutDeviceKey } from "./workout-device-details";
import { workoutMuscles } from "./workout-muscle-focus";
import { planDateOffset, readWorkoutDraft, workoutDraftKey, type PlannedSet, type PlanSlot, type WorkoutWeek } from "./weekly-workouts";
import type { WorkoutRecords } from "./workout-records";
import { bestSet, exerciseKey, formatWorkoutNumber, formatWorkoutSet, type Workout, type WorkoutSet } from "./workouts";

type Muscle = ReturnType<typeof workoutMuscles>[number];
const muscleGroups = [
  ["Chest", ["pectoralis-major"]],
  ["Lats", ["latissimus-dorsi"]],
  ["Upper back", ["rhomboids"]],
  ["Front delts", ["anterior-deltoid"]],
  ["Side delts", ["lateral-deltoid"]],
  ["Rear delts", ["posterior-deltoid"]],
  ["Biceps", ["biceps-brachii"]],
  ["Triceps", ["triceps-brachii"]],
  ["Forearms", ["brachioradialis"]],
  ["Core", ["rectus-abdominis", "transverse-abdominis"]],
  ["Quads", ["quadriceps"]],
  ["Hamstrings", ["hamstrings"]],
  ["Glutes", ["gluteus-maximus"]],
  ["Calves", ["gastrocnemius", "soleus"]],
] satisfies ReadonlyArray<readonly [string, readonly Muscle[]]>;

export type WorkoutHistory = {
  workouts: Workout[];
  records: WorkoutRecords;
  oldestPageDate: string | null;
  pending: boolean;
  error: string;
  loadOlder: () => void;
  retry: () => void;
};

export function weeklyMuscleSets(week: WorkoutWeek, start: string, workouts: Workout[]) {
  const { plan, sessions, accountId } = week;
  const rows = muscleGroups.map(([label]) => ({ label, planned: 0, logged: 0 }));
  const targets = new Map<string, typeof rows>();
  const catalogNames = new Map<string, string>();

  for (const [id, exercise] of Object.entries(plan.catalog)) {
    const muscles = workoutMuscles(id, exercise.muscle);
    targets.set(id, rows.filter((_, index) => muscleGroups[index][1].some((muscle) => muscles.includes(muscle))));
  }
  for (const day of plan.days) {
    for (const slot of day.slots) {
      if (slot.unit === "minutes") continue;
      for (const id of [slot.exercise, ...plan.catalog[slot.exercise].alternatives]) {
        catalogNames.set(plannedExerciseKey(plan.catalog[id].name, slot.unit), id);
      }
    }
  }

  plan.days.forEach((day, dayIndex) => {
    const date = planDateOffset(start, dayIndex);
    const session = sessions.find((entry) => entry.date === date);
    const draft = readWorkoutDraft(workoutDraftKey(accountId, plan.id, date), day);
    const current = draft?.revision === (session?.revision ?? 0) ? draft.progress : session;
    const details = readWorkoutDetails(workoutDeviceKey(accountId, plan.id, date));
    day.slots.forEach((slot, index) => {
      if (slot.unit === "minutes") return;
      const saved = current?.slots[index];
      const id = saved?.exercise ?? slot.exercise;
      const logged = (saved?.sets.filter(({ checked }) => checked).length ?? 0)
        + exerciseDetails(details, index, id).extraSets.filter(({ checked }) => checked).length;
      for (const row of targets.get(id) ?? []) {
        row.planned += slot.sets;
        row.logged += logged;
      }
    });
  });

  let unassigned = 0;
  const end = planDateOffset(start, 6);
  for (const workout of workouts) {
    if (workout.weeklyPlan || workout.date < start || workout.date > end) continue;
    for (const exercise of workout.exercises) {
      const id = catalogNames.get(exerciseKey(exercise));
      const assigned = id ? targets.get(id) : undefined;
      if (!assigned?.length) {
        if (exercise.type === "strength") unassigned += exercise.sets.length;
        continue;
      }
      const logged = exercise.type === "strength" ? exercise.sets.length : exercise.timedSetsSeconds?.length ?? 1;
      for (const row of assigned) row.logged += logged;
    }
  }
  return { rows, unassigned };
}

type PreviousPerformance = { date: string; set: WorkoutSet; sets: WorkoutSet[] } | { date: string; seconds: number; setSeconds: number[] };

export function previousPerformances(workouts: Workout[], date: string) {
  const results = new Map<string, PreviousPerformance>();
  for (const workout of workouts) {
    if (workout.date >= date) continue;
    const session = new Map<string, PreviousPerformance>();
    for (const exercise of workout.exercises) {
      const key = exerciseKey(exercise);
      if (results.has(key)) continue;
      const prior = session.get(key);
      if (exercise.type === "strength" && exercise.sets.length > 0) {
        const set = bestSet(exercise.sets);
        session.set(key, prior && "set" in prior
          ? { date: workout.date, set: bestSet([prior.set, set]), sets: [...prior.sets, ...exercise.sets] }
          : { date: workout.date, set, sets: exercise.sets });
      } else if (exercise.type === "timed") {
        const setSeconds = [...(prior && "seconds" in prior ? prior.setSeconds : []),
          ...(exercise.timedSetsSeconds?.length ? exercise.timedSetsSeconds : [exercise.minutes * 60])];
        const seconds = Math.max(...setSeconds);
        if (seconds > 0) session.set(key, { date: workout.date, seconds, setSeconds });
      }
    }
    session.forEach((performance, key) => results.set(key, performance));
  }
  return results;
}

export function copyPreviousSets(sets: PlannedSet[], previous: PreviousPerformance, unit: PlanSlot["unit"]) {
  const source = "set" in previous
    ? previous.sets.map(({ reps, weightKg }) => ({ count: reps, weightKg: weightKg || null }))
    : previous.setSeconds.map((seconds) => ({ count: unit === "minutes" ? Number((seconds / 60).toFixed(2)) : seconds, weightKg: null }));
  return sets.map((set, index) => set.checked ? set : { ...set, ...(source[index] ?? source.at(-1)) });
}

export function plannedExerciseKey(name: string, unit: PlanSlot["unit"]) {
  return exerciseKey({ name, type: unit === "reps" ? "strength" : "timed" });
}

export function formatPreviousPerformance(value: PreviousPerformance, unit: PlanSlot["unit"]) {
  if ("set" in value) return formatWorkoutSet(value.set);
  return unit === "minutes" ? `${formatWorkoutNumber(value.seconds / 60)} min` : `${formatWorkoutNumber(value.seconds)} sec`;
}
