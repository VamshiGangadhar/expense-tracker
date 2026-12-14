"use client";

import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { ChevronDown, Dumbbell, Plus, Repeat2, Timer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import API_CONFIG from "@/lib/api-config";
import { cn } from "@/lib/utils";
import {
  describeResult, exerciseKey, formatWorkoutDate, formatWorkoutNumber, formatWorkoutSet, localWorkoutDate as today,
  type BodyMeasurements, type Workout, type WorkoutExercise, type WorkoutPage,
} from "@/lib/workouts";
import WorkoutProgress from "./workout-progress";
import WorkoutMuscleCoverage from "./workout-muscle-coverage";
import WeeklyWorkoutPlan from "./weekly-workout-plan";
import WorkoutNumberEdit from "./workout-number-edit";
import { useWorkoutTheme } from "@/lib/workout-theme";
import { readDeviceWorkoutRecords, withDeviceWorkouts } from "@/lib/workout-device-details";
import type { WorkoutHistory } from "@/lib/workout-insights";

const workoutsUrl = `${API_CONFIG.BASE_URL}/api/workouts`;

type SetDraft = { id: string; reps: string; weightKg: string; done: boolean };
type ExerciseDraft =
  | { id: string; type: "strength"; name: string; sets: SetDraft[] }
  | { id: string; type: "timed"; name: string; minutes: string; distanceKm: string; done: boolean };
type Draft = {
  _id: string;
  date: string;
  name: string;
  durationMinutes: string;
  bodyWeightKg: string;
  notes: string;
  exercises: ExerciseDraft[];
};

function draftId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) =>
    byte.toString(16).padStart(2, "0")).join("");
}

function blankExercise(type: WorkoutExercise["type"]): ExerciseDraft {
  return type === "strength"
    ? { id: draftId(), type, name: "", sets: [{ id: draftId(), reps: "", weightKg: "", done: false }] }
    : { id: draftId(), type, name: "", minutes: "", distanceKm: "", done: false };
}

function exerciseDraft(exercise: WorkoutExercise, done = false): ExerciseDraft {
  return exercise.type === "strength"
    ? { ...exercise, id: draftId(), sets: exercise.sets.map(({ reps, weightKg }) => ({
      id: draftId(), reps: String(reps), weightKg: weightKg ? String(weightKg) : "", done,
    })) }
    : {
      ...exercise, id: draftId(), minutes: String(exercise.minutes),
      distanceKm: exercise.distanceKm == null ? "" : String(exercise.distanceKm), done,
    };
}

function createDraft(workout?: Workout, repeat = false): Draft {
  const editing = workout && !repeat;
  return {
    _id: editing ? workout._id : Math.floor(Date.now() / 1000).toString(16).padStart(8, "0") + draftId(),
    date: editing ? workout.date : today(),
    name: workout?.name ?? "",
    durationMinutes: editing && workout.durationMinutes != null ? String(workout.durationMinutes) : "",
    bodyWeightKg: editing && workout.bodyWeightKg != null ? String(workout.bodyWeightKg) : "",
    notes: editing ? workout.notes : "",
    exercises: workout?.exercises.map((exercise) => exerciseDraft(exercise, Boolean(editing))) ?? [],
  };
}

function completedCount(exercise: ExerciseDraft) {
  return exercise.type === "strength" ? exercise.sets.filter(({ done }) => done).length : Number(exercise.done);
}

function authHeaders() {
  return { Authorization: `Bearer ${localStorage.getItem("expense_tracker_token")}` };
}

function message(error: unknown, fallback: string) {
  return axios.isAxiosError<{ error?: string }>(error) ? error.response?.data?.error ?? fallback : fallback;
}

export default function WorkoutTracker({ accountId, measurements, onMeasurementsChange }: {
  accountId: string | null;
  measurements: BodyMeasurements | null;
  onMeasurementsChange: (measurements: BodyMeasurements) => Promise<boolean>;
}) {
  const [view, setView] = useState<"plan" | "log" | "progress">("plan");
  const [planDate, setPlanDate] = useState<string>();
  const { dark } = useWorkoutTheme();
  const [remoteWorkouts, setWorkouts] = useState<Workout[]>([]);
  const [deviceRecords, setDeviceRecords] = useState(() => readDeviceWorkoutRecords(accountId));
  const workouts = useMemo(() => withDeviceWorkouts(accountId, remoteWorkouts, deviceRecords),
    [accountId, remoteWorkouts, deviceRecords]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [historyError, setHistoryError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [status, setStatus] = useState("");
  const draftHeading = useRef<HTMLHeadingElement>(null);
  const olderRequest = useRef<AbortController | null>(null);
  const draftKey = draft?._id;

  useEffect(() => {
    const request = new AbortController();
    setLoading(true);
    setLoadingOlder(false);
    setHistoryError("");
    axios.get<WorkoutPage>(workoutsUrl, {
      params: { includePlan: 1 }, headers: authHeaders(), timeout: 15000, signal: request.signal,
    }).then(({ data }) => {
      if (request.signal.aborted) return;
      setWorkouts(data.workouts);
      setNextBefore(data.nextBefore);
    }).catch((error) => {
      if (!request.signal.aborted) setHistoryError(message(error, "Could not load workouts."));
    }).finally(() => {
      if (!request.signal.aborted) setLoading(false);
    });
    return () => {
      request.abort();
      olderRequest.current?.abort();
      olderRequest.current = null;
    };
  }, [attempt]);

  useEffect(() => {
    if (draftKey) draftHeading.current?.focus();
  }, [draftKey]);

  const loadOlder = useCallback(async () => {
    if (!nextBefore || olderRequest.current) return;
    const request = new AbortController();
    olderRequest.current = request;
    setLoadingOlder(true);
    setHistoryError("");
    try {
      const { data } = await axios.get<WorkoutPage>(workoutsUrl, {
        headers: authHeaders(), timeout: 15000, params: { before: nextBefore, includePlan: 1 }, signal: request.signal,
      });
      if (request.signal.aborted) return;
      setWorkouts((current) => {
        const loaded = new Set(current.map(({ _id }) => _id));
        return [...current, ...data.workouts.filter(({ _id }) => !loaded.has(_id))]
          .sort((left, right) => right.date.localeCompare(left.date) || right._id.localeCompare(left._id));
      });
      setNextBefore(data.nextBefore);
    } catch (error) {
      if (!request.signal.aborted) setHistoryError(message(error, "Could not load older workouts."));
    } finally {
      if (olderRequest.current === request) {
        olderRequest.current = null;
        setLoadingOlder(false);
      }
    }
  }, [nextBefore]);

  const onHistoryChange = useCallback((source: "server" | "device") => {
    if (source === "device") setDeviceRecords(readDeviceWorkoutRecords(accountId));
    else setAttempt((value) => value + 1);
  }, [accountId]);
  const history: WorkoutHistory = {
    workouts, oldestPageDate: nextBefore?.slice(0, 10) ?? null, pending: loading || loadingOlder, error: historyError,
    loadOlder,
    retry: () => setAttempt((value) => value + 1),
  };

  function startWorkout(workout?: Workout, repeat = false) {
    setDraft(createDraft(workout, repeat));
    setView("log");
    setSaveError("");
    setStatus(repeat ? "Previous sets copied. Check them off as you complete this session." : "");
  }

  function updateExercise(exercise: ExerciseDraft) {
    setDraft((current) => current && {
      ...current,
      exercises: current.exercises.map((item) => item.id === exercise.id ? exercise : item),
    });
  }

  async function saveWorkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || saving || loading) return;
    const completed = draft.exercises.filter((exercise) => completedCount(exercise) > 0);
    if (!completed.length) return;
    if (completed.some(({ name }) => !name.trim())) {
      setSaveError("Enter a name for each completed exercise.");
      return;
    }

    setSaving(true);
    setSaveError("");
    setStatus("");
    try {
      const { data } = await axios.put<Workout>(`${workoutsUrl}/${draft._id}`, {
        date: draft.date,
        name: draft.name.trim() || "Workout",
        durationMinutes: draft.durationMinutes ? Number(draft.durationMinutes) : null,
        bodyWeightKg: draft.bodyWeightKg ? Number(draft.bodyWeightKg) : null,
        notes: draft.notes,
        exercises: completed.map((exercise): WorkoutExercise => exercise.type === "strength"
          ? {
            type: exercise.type, name: exercise.name.trim(),
            sets: exercise.sets.filter(({ done }) => done).map(({ reps, weightKg }) => ({ reps: Number(reps), weightKg: Number(weightKg) })),
          }
          : {
            type: exercise.type, name: exercise.name.trim(), minutes: Number(exercise.minutes),
            distanceKm: exercise.distanceKm ? Number(exercise.distanceKm) : null,
          }),
      }, { headers: authHeaders(), timeout: 15000 });
      setWorkouts((current) => [data, ...current.filter(({ _id }) => _id !== data._id)]
        .sort((left, right) => right.date.localeCompare(left.date) || right._id.localeCompare(left._id)));
      setDraft(null);
      setStatus("Workout saved.");
    } catch (error) {
      setSaveError(message(error, "Could not save this workout. Try again."));
    } finally {
      setSaving(false);
    }
  }

  const previousExercises = new Map<string, WorkoutExercise>();
  for (const workout of workouts) {
    if (workout._id === draft?._id || (draft && workout.date > draft.date)) continue;
    for (const exercise of workout.exercises) {
      const key = exerciseKey(exercise);
      if (!previousExercises.has(key)) previousExercises.set(key, exercise);
    }
  }

  const checked = draft?.exercises.reduce((sum, exercise) => sum + completedCount(exercise), 0) ?? 0;
  const inDraft = new Set(draft?.exercises.map(exerciseKey));
  const recentExercises = Array.from(previousExercises.values())
    .filter((exercise) => !inDraft.has(exerciseKey(exercise))).slice(0, 4);

  return (
    <div className={dark ? "dark" : undefined}>
      <div className="dark:bg-slate-950 dark:text-slate-100 dark:[color-scheme:dark]">
        <div className="mx-auto max-w-4xl space-y-5 px-3 py-5 sm:px-6 sm:py-8">
          <div aria-label="Workout views" role="group"
            className="inline-flex rounded-lg border bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
            {(["plan", "log", "progress"] as const).map((tab) => (
              <Button key={tab} type="button" variant="ghost" aria-pressed={view === tab}
                disabled={saving} onClick={() => {
                  if (view === "plan" && tab !== "plan") setAttempt((value) => value + 1);
                  setView(tab);
                }}
                className="min-h-11 px-4 capitalize aria-pressed:bg-tracker-mist aria-pressed:text-tracker-deep dark:text-slate-200 dark:hover:bg-slate-800 dark:aria-pressed:bg-sky-950 dark:aria-pressed:text-sky-200">
                {tab === "log" ? "Log" : tab === "plan" ? "Plan" : "Progress"}
              </Button>
            ))}
          </div>
          {view === "plan" && <WeeklyWorkoutPlan initialDate={planDate} measurements={measurements} history={history}
            onHistoryChange={onHistoryChange} onMeasurementsChange={onMeasurementsChange} />}
          {view === "progress" && <WorkoutMuscleCoverage history={history} />}
          {status && view === "log" && <p role="status" className="text-sm font-medium text-tracker-deep">{status}</p>}
          {view === "log" && draft && (
            <form onSubmit={saveWorkout} className="rounded-lg border bg-white dark:border-slate-700 dark:bg-slate-900">
              <fieldset disabled={saving} className="min-w-0 space-y-5 px-3 pt-4 sm:px-5">
                <h2 ref={draftHeading} tabIndex={-1} className="text-xl font-semibold text-gray-900 dark:text-slate-100">
                  {workouts.some(({ _id }) => _id === draft._id) ? "Edit workout" : "Log workout"}
                </h2>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="lg" className="px-3" disabled={draft.exercises.length >= 30}
                    onClick={() => setDraft({ ...draft, exercises: [...draft.exercises, blankExercise("strength")] })}>
                    <Dumbbell aria-hidden="true" /> Add strength
                  </Button>
                  <Button type="button" variant="outline" size="lg" className="px-3" disabled={draft.exercises.length >= 30}
                    onClick={() => setDraft({ ...draft, exercises: [...draft.exercises, blankExercise("timed")] })}>
                    <Timer aria-hidden="true" /> Add timed
                  </Button>
                </div>
                {recentExercises.length > 0 && draft.exercises.length < 30 && (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="mr-1 text-xs font-medium text-gray-600 dark:text-slate-400">Recent exercises</span>
                    {recentExercises.map((exercise) => (
                      <Button key={exerciseKey(exercise)} type="button" variant="ghost" className="min-h-11 max-w-full px-2 text-tracker-deep"
                        onClick={() => setDraft({ ...draft, exercises: [...draft.exercises, exerciseDraft(exercise)] })}>
                        <Plus aria-hidden="true" /> <span className="truncate">{exercise.name}</span>
                      </Button>
                    ))}
                  </div>
                )}
                <div className="divide-y">
                  {draft.exercises.map((exercise, index) => {
                    const previous = previousExercises.get(exerciseKey(exercise));
                    return (
                      <fieldset key={exercise.id} className="min-w-0 space-y-3 py-3">
                        <legend className="pt-3 text-xs font-medium text-gray-600 dark:text-slate-400">{exercise.type === "strength" ? "Strength" : "Cardio or timed"}</legend>
                        <div className="flex items-end gap-2">
                          <label className="min-w-0 flex-1 text-sm font-medium text-gray-700 dark:text-slate-300">
                            Exercise {index + 1}
                            <Input required={completedCount(exercise) > 0} maxLength={80} list={`workout-suggestions-${exercise.type}`}
                              placeholder={exercise.type === "strength" ? "e.g. Leg press" : "e.g. Treadmill or plank"}
                              value={exercise.name}
                              onChange={(event) => updateExercise({ ...exercise, name: event.currentTarget.value })} />
                          </label>
                          <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={`Remove exercise ${index + 1}`}
                            onClick={() => setDraft({ ...draft, exercises: draft.exercises.filter(({ id }) => id !== exercise.id) })}>
                            <X aria-hidden="true" />
                          </Button>
                        </div>
                        {previous && <p className="text-xs text-tracker-deep">Previous session · {describeResult(previous)}</p>}
                        {exercise.type === "strength" ? (
                          <div className="space-y-2">
                            <div aria-hidden="true" className="grid grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem] gap-1 px-1 text-xs font-medium text-gray-600 dark:text-slate-400">
                              <span>Set</span><span>Reps</span><span>Load (kg)</span>
                            </div>
                            {exercise.sets.map((set, setIndex) => {
                              const updateSet = (change: Partial<SetDraft>) => updateExercise({
                                ...exercise,
                                sets: exercise.sets.map((row) => row.id === set.id ? { ...row, ...change } : row),
                              });
                              return (
                                <div key={set.id} className={cn(
                                  "grid grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-center gap-1 rounded-md p-1",
                                  set.done && "bg-tracker-mist"
                                )}>
                                  <label className="flex min-h-11 cursor-pointer items-center justify-center gap-1 text-xs text-gray-600 dark:text-slate-400">
                                    <span aria-hidden="true">{setIndex + 1}</span>
                                    <input type="checkbox" className="size-5 accent-tracker-deep" checked={set.done}
                                      aria-label={`Complete set ${setIndex + 1} for exercise ${index + 1}`}
                                      onChange={(event) => updateSet({ done: event.currentTarget.checked })} />
                                  </label>
                                  <Input type="number" inputMode="numeric" required={set.done} min={set.done ? 1 : undefined}
                                    max={set.done ? 1000 : undefined} step={set.done ? 1 : "any"} value={set.reps}
                                    aria-label={`Reps for exercise ${index + 1}, set ${setIndex + 1}`}
                                    onChange={(event) => updateSet({ reps: event.currentTarget.value })} />
                                  <Input type="number" inputMode="decimal" min={set.done ? 0 : undefined} max={set.done ? 2000 : undefined}
                                    step={set.done ? 0.01 : "any"} placeholder="—" className="px-2" value={set.weightKg}
                                    aria-label={`Weight in kg for exercise ${index + 1}, set ${setIndex + 1}`}
                                    onChange={(event) => updateSet({ weightKg: event.currentTarget.value })} />
                                  <Button type="button" variant="ghost" size="icon" className="size-11" disabled={exercise.sets.length === 1}
                                    aria-label={`Remove set ${setIndex + 1} from exercise ${index + 1}`}
                                    onClick={() => updateExercise({ ...exercise, sets: exercise.sets.filter(({ id }) => id !== set.id) })}>
                                    <X aria-hidden="true" />
                                  </Button>
                                </div>
                              );
                            })}
                            <Button type="button" variant="ghost" className="min-h-11 px-2 text-tracker-deep" disabled={exercise.sets.length >= 30}
                              onClick={() => updateExercise({ ...exercise, sets: [...exercise.sets, { ...exercise.sets.at(-1)!, id: draftId(), done: false }] })}>
                              <Plus aria-hidden="true" /> Add set
                            </Button>
                          </div>
                        ) : (
                          <div className={cn("grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] items-end gap-2 rounded-md p-1", exercise.done && "bg-tracker-mist")}>
                            <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                              <input type="checkbox" className="size-5 accent-tracker-deep" checked={exercise.done}
                                aria-label={`Complete timed exercise ${index + 1}`}
                                onChange={(event) => updateExercise({ ...exercise, done: event.currentTarget.checked })} />
                            </label>
                            <label className="text-xs font-medium text-gray-700 dark:text-slate-300">
                              Time (min)
                              <Input required={exercise.done} type="number" inputMode="decimal" min={exercise.done ? 0.01 : undefined}
                                max={exercise.done ? 1440 : undefined} step={exercise.done ? 0.01 : "any"}
                                value={exercise.minutes} onChange={(event) => updateExercise({ ...exercise, minutes: event.currentTarget.value })} />
                            </label>
                            <label className="text-xs font-medium text-gray-700 dark:text-slate-300">
                              Distance (km)
                              <Input type="number" inputMode="decimal" min={exercise.done ? 0.01 : undefined}
                                max={exercise.done ? 1000 : undefined} step={exercise.done ? 0.01 : "any"} placeholder="Optional"
                                value={exercise.distanceKm}
                                onChange={(event) => updateExercise({ ...exercise, distanceKm: event.currentTarget.value })} />
                            </label>
                          </div>
                        )}
                      </fieldset>
                    );
                  })}
                  {(["strength", "timed"] as const).map((type) => (
                    <datalist key={type} id={`workout-suggestions-${type}`}>
                      {Array.from(previousExercises.values()).filter((exercise) => exercise.type === type).map(({ name }) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  ))}
                </div>
                <details className="group border-t pt-2" onInvalidCapture={(event) => { event.currentTarget.open = true; }}>
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-gray-700 [&::-webkit-details-marker]:hidden">
                    <span>Session details <span className="ml-1 text-xs font-normal text-gray-600 dark:text-slate-400">
                      {draft.date === today() ? "Today" : draft.date ? formatWorkoutDate(draft.date) : "Choose date"}
                    </span></span>
                    <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180 motion-safe:transition-transform" />
                  </summary>
                  <div className="grid grid-cols-2 gap-3 pb-2">
                    <label className="col-span-2 text-sm font-medium text-gray-700 sm:col-span-1">
                      Workout name
                      <Input maxLength={80} placeholder="Workout" value={draft.name}
                        onChange={(event) => setDraft({ ...draft, name: event.currentTarget.value })} />
                    </label>
                    <label className="min-w-0 text-sm font-medium text-gray-700 dark:text-slate-300">
                      Date
                      <Input type="date" required min="1000-01-01" max={today()} value={draft.date}
                        onChange={(event) => setDraft({ ...draft, date: event.currentTarget.value })} />
                    </label>
                    <label className="text-sm font-medium text-gray-700 dark:text-slate-300">
                      Duration (min)
                      <Input type="number" inputMode="decimal" min={1} max={1440} step={0.01}
                        placeholder="Optional" value={draft.durationMinutes}
                        onChange={(event) => setDraft({ ...draft, durationMinutes: event.currentTarget.value })} />
                    </label>
                    <div className="flex items-end">
                      <WorkoutNumberEdit title="Weigh-in" label="Body weight (kg)" unit="kg"
                        min={10} max={600} step={0.1} value={draft.bodyWeightKg ? Number(draft.bodyWeightKg) : null}
                        suggestion={measurements?.bodyWeightKg}
                        onSave={(value) => setDraft({ ...draft, bodyWeightKg: value === null ? "" : String(value) })} />
                    </div>
                    <label className="col-span-2 text-sm font-medium text-gray-700 dark:text-slate-300">
                      Session notes
                      <textarea rows={2} maxLength={600} placeholder="Optional" value={draft.notes}
                        onChange={(event) => setDraft({ ...draft, notes: event.currentTarget.value })}
                        className="mt-1 block w-full resize-y rounded-md border bg-white px-3 py-2 text-base" />
                    </label>
                  </div>
                </details>
                <div className="-mx-3 flex flex-wrap items-center gap-2 border-t bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-900 sm:sticky sm:bottom-[calc(4rem+env(safe-area-inset-bottom))] sm:z-10 sm:-mx-5 sm:px-5">
                  <Button type="submit" size="lg" disabled={saving || loading || checked === 0}
                    className="bg-tracker-deep hover:bg-tracker-deep/90">{saving ? "Saving…" : "Save workout"}</Button>
                  <Button type="button" variant="ghost" size="lg" className="px-3" onClick={() => {
                    setDraft(null);
                    setSaveError("");
                    setStatus("");
                  }}>Cancel</Button>
                  <p aria-live="polite" className="ml-auto text-xs tabular-nums text-gray-600 dark:text-slate-400">{checked} completed</p>
                  {saveError && <p role="alert" className="basis-full text-sm text-red-700">{saveError}</p>}
                </div>
              </fieldset>
            </form>
          )}

          {view === "log" && !draft && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="lg" className="bg-tracker-deep px-4 hover:bg-tracker-deep/90" onClick={() => startWorkout()}>
                <Plus aria-hidden="true" /> Log workout
              </Button>
              {workouts.length > 0 && (
                <Button type="button" size="lg" variant="outline" className="px-4" onClick={() => startWorkout(workouts[0], true)}>
                  <Repeat2 aria-hidden="true" /> Repeat last workout
                </Button>
              )}
            </div>
          )}

          {view !== "plan" && (loading ? <p role="status" className="text-sm text-gray-600 dark:text-slate-400">Loading workouts…</p> : (
            <>
              {view === "progress" && <WorkoutProgress workouts={workouts} measurements={measurements} onEditMeasurements={() => {
                setView("plan");
                requestAnimationFrame(() => document.getElementById("workout-measurements")?.scrollIntoView({ block: "start" }));
              }} />}
              {view === "log" && (
                <section aria-labelledby="workout-history">
                  <h2 id="workout-history" className="mb-3 text-xl font-semibold text-gray-900 dark:text-slate-100">Workout history</h2>
                  {workouts.length === 0 && !historyError && <p className="text-sm text-gray-600 dark:text-slate-400">No workouts logged yet.</p>}
                  <div className="divide-y border-y bg-white dark:divide-slate-800 dark:border-slate-700 dark:bg-slate-900">
                    {workouts.map((workout) => (
                      <details key={workout._id} className="group px-3 sm:px-4">
                        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-2 focus-visible:outline focus-visible:outline-tracker-deep [&::-webkit-details-marker]:hidden">
                          <div className="min-w-0">
                            <p className="break-words font-medium text-gray-900 dark:text-slate-100">{workout.name}</p>
                            <p className="text-xs text-gray-600 dark:text-slate-400">
                              <time dateTime={workout.date}>{formatWorkoutDate(workout.date)}</time>
                              {` · ${workout.exercises.length} ${workout.exercises.length === 1 ? "exercise" : "exercises"}`}
                              {workout.durationMinutes != null && ` · ${formatWorkoutNumber(workout.durationMinutes)} min`}
                            </p>
                          </div>
                          <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-gray-600 group-open:rotate-180 motion-safe:transition-transform" />
                        </summary>
                        <ul className="space-y-2 border-t py-3">
                          {workout.exercises.map((exercise, index) => (
                            <li key={index} className="text-sm">
                              <span className="font-medium text-gray-900 dark:text-slate-100">{exercise.name}</span>
                              <p className="text-gray-600 dark:text-slate-400">{exercise.type === "strength"
                                ? exercise.sets.map(formatWorkoutSet).join(" · ") : describeResult(exercise)}</p>
                            </li>
                          ))}
                        </ul>
                        {workout.bodyWeightKg != null && (
                          <p className="mb-2 text-sm text-gray-600 dark:text-slate-400">Weigh-in · {formatWorkoutNumber(workout.bodyWeightKg)} kg</p>
                        )}
                        {workout.notes && <p className="mb-3 whitespace-pre-wrap break-words text-sm text-gray-600 dark:text-slate-400">{workout.notes}</p>}
                        {workout.weeklyPlan ? (
                          <Button type="button" variant="outline" className="mb-3" onClick={() => {
                            setPlanDate(workout.date);
                            setView("plan");
                          }}>View in plan</Button>
                        ) : (
                          <Button type="button" variant="outline" disabled={!!draft} className="mb-3" onClick={() => startWorkout(workout)}>Edit workout</Button>
                        )}
                      </details>
                    ))}
                  </div>
                </section>
              )}
              {historyError && <p role="alert" className="text-sm text-red-700">{historyError}</p>}
              {(nextBefore || historyError) && (
                <Button type="button" variant="outline" disabled={loadingOlder} onClick={nextBefore
                  ? loadOlder : () => setAttempt((current) => current + 1)}>
                  {loadingOlder ? "Loading…" : historyError ? "Retry" : "Load older workouts"}
                </Button>
              )}
            </>
          ))}
        </div>
      </div>
    </div>
  );
}
