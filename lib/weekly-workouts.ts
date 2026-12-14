export type ExerciseInfo = {
  name: string;
  muscle: string;
  equipment: string;
  cue: string;
  alternatives: string[];
  image: string;
  preview: string[];
};

export type PlanSlot = {
  exercise: string;
  sets: number;
  min: number;
  max: number;
  unit: "reps" | "seconds" | "minutes";
  rest: number;
  perSide?: boolean;
};

export type PlanDay = { label: string; title: string; minutes: number; slots: PlanSlot[] };
export type WeeklyPlan = { id: string; days: PlanDay[]; catalog: Record<string, ExerciseInfo> };
export type PlannedSet = { count: number | null; weightKg: number | null; checked: boolean };
export type WorkoutSlot = { exercise: string; sets: PlannedSet[] };
export type DayProgress = {
  completed: boolean;
  bodyWeightKg: number | null;
  cardioMinutes: number | null;
  slots: WorkoutSlot[];
};
export type PlannedSession = DayProgress & { date: string; id: string; revision: number };
export type WorkoutWeek = { plan: WeeklyPlan; sessions: PlannedSession[]; accountId: string };
export type WorkoutDayDraft = { revision: number; progress: DayProgress };
export type PersonalRecord = { name: string; date: string; set: { weightKg: number; reps: number } };

export function workoutDraftKey(accountId: string, planId: string, date: string) {
  return `weekly-workout:${accountId}:${planId}:${date}`;
}

export function readWorkoutDraft(key: string, day: PlanDay): WorkoutDayDraft | null {
  try {
    const value = sessionStorage.getItem(key);
    const draft: WorkoutDayDraft | null = value ? JSON.parse(value) : null;
    if (draft && Number.isInteger(draft.revision) && Array.isArray(draft.progress?.slots)
        && draft.progress.slots.length === day.slots.length && draft.progress.slots.every((slot) =>
          typeof slot?.exercise === "string" && Array.isArray(slot.sets) && slot.sets.every((set) => set != null))) return draft;
  } catch {
    // Browser storage can be unavailable.
  }
  return null;
}

export function planDateOffset(value: string, days: number) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function weekStart(value: string) {
  const weekday = new Date(`${value}T00:00:00Z`).getUTCDay();
  return planDateOffset(value, -((weekday + 6) % 7));
}

export function emptyDay(day: PlanDay): DayProgress {
  return {
    completed: false,
    bodyWeightKg: null,
    cardioMinutes: null,
    slots: day.slots.map((target) => ({
      exercise: target.exercise,
      sets: Array.from({ length: target.sets }, () => ({ count: target.min, weightKg: null, checked: false })),
    })),
  };
}

export function countChecked(slots: WorkoutSlot[]) {
  return slots.reduce((count, slot) => count + slot.sets.filter(({ checked }) => checked).length, 0);
}

export function setTarget(slot: PlanSlot) {
  const range = slot.min === slot.max ? slot.min : `${slot.min}–${slot.max}`;
  const unit = slot.unit === "seconds" ? "sec" : slot.unit === "minutes" ? "min" : "reps";
  const amount = `${range} ${unit}${slot.perSide ? " each leg" : ""}`;
  return slot.unit === "minutes" && slot.sets === 1 ? amount : `${slot.sets} × ${amount}`;
}

export function sessionProgress(source: DayProgress): DayProgress {
  return {
    completed: source.completed,
    bodyWeightKg: source.bodyWeightKg,
    cardioMinutes: source.cardioMinutes ?? null,
    slots: source.slots.map(({ exercise, sets }) => ({
      exercise, sets: sets.map(({ count, weightKg, checked }) => ({ count, weightKg, checked })),
    })),
  };
}
