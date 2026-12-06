export type WorkoutSet = { reps: number; weightKg: number };

export type BodyMeasurements = { heightCm: number | null; bodyWeightKg: number | null };

export type WorkoutExercise =
  | { type: "strength"; name: string; sets: WorkoutSet[] }
  | { type: "timed"; name: string; minutes: number; distanceKm: number | null; timedSetsSeconds?: number[] };

export type Workout = {
  _id: string;
  date: string;
  name: string;
  durationMinutes: number | null;
  bodyWeightKg?: number | null;
  notes: string;
  weeklyPlan?: { id: string };
  exercises: WorkoutExercise[];
};

export type WorkoutPage = { workouts: Workout[]; nextBefore: string | null };

const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const workoutDate = new Intl.DateTimeFormat(undefined, {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

export function localWorkoutDate() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0")).join("-");
}

export function formatWorkoutDate(date: string) {
  return workoutDate.format(new Date(`${date}T00:00:00Z`));
}

export function formatWorkoutNumber(value: number) {
  return numberFormat.format(value);
}

export function exerciseKey(exercise: Pick<WorkoutExercise, "type" | "name">) {
  return `${exercise.type}:${exercise.name.trim().replace(/\s+/g, " ").toLowerCase()}`;
}

export function bestSet(sets: WorkoutSet[]) {
  return sets.reduce((best, set) =>
    set.weightKg > best.weightKg || (set.weightKg === best.weightKg && set.reps > best.reps) ? set : best,
  );
}

export function formatWorkoutSet({ reps, weightKg }: WorkoutSet) {
  return weightKg > 0 ? `${formatWorkoutNumber(weightKg)} kg × ${reps}` : `${reps} reps · bodyweight`;
}

export function describeResult(exercise: WorkoutExercise) {
  if (exercise.type === "strength") return formatWorkoutSet(bestSet(exercise.sets));
  const minutes = `${formatWorkoutNumber(exercise.minutes)} min`;
  return exercise.distanceKm == null ? minutes : `${minutes} · ${formatWorkoutNumber(exercise.distanceKm)} km`;
}
