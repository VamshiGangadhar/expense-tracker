"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Copy, History, Plus, Repeat2, Trophy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import WorkoutExerciseSwap from "./workout-exercise-swap";
import WorkoutNumberEdit from "./workout-number-edit";
import { WorkoutElapsed, WorkoutRest } from "./workout-timers";
import { cn } from "@/lib/utils";
import { formatWorkoutDate } from "@/lib/workouts";
import { getWorkoutMuscleFocus } from "@/lib/workout-muscle-focus";
import { useWeeklyWorkoutDay } from "@/lib/use-weekly-workout-day";
import { copyPreviousSets, formatPreviousPerformance, plannedExerciseKey, previousPerformances, type WorkoutHistory } from "@/lib/workout-insights";
import { bestCheckedEffort, compareEfforts, formatEffort } from "@/lib/workout-records";
import {
  checkedExtraSets, deviceWorkoutRecord, elapsedWorkoutMs, exerciseDetails, formatWorkoutTimer, readWorkoutDetails,
  setIntervals, workoutDeviceKey, type WorkoutDeviceDetails,
} from "@/lib/workout-device-details";
import {
  countChecked, emptyDay, setTarget, workoutDraftKey, type DayProgress, type PlanDay, type PlannedSession, type PlannedSet, type WeeklyPlan,
} from "@/lib/weekly-workouts";


export default function WeeklyWorkoutDay({
  accountId, plan, day, date, session, profileWeight, history, onHistoryChange, onSaved, onDeviceFinish,
}: {
  accountId: string;
  plan: WeeklyPlan;
  day: PlanDay;
  date: string;
  session?: PlannedSession;
  profileWeight?: number | null;
  history: WorkoutHistory;
  onHistoryChange: (source: "server" | "device") => void;
  onSaved: (session: PlannedSession) => void;
  onDeviceFinish: () => void;
}) {
  const lastSavedCompleted = useRef(session?.completed === true);
  const saveSession = useCallback((saved: PlannedSession) => {
    onSaved(saved);
    if (saved.completed || lastSavedCompleted.current) onHistoryChange("server");
    lastSavedCompleted.current = saved.completed;
  }, [onHistoryChange, onSaved]);
  const { progress, update, dirty, status, conflict, resolveConflict, retry } = useWeeklyWorkoutDay(
    workoutDraftKey(accountId, plan.id, date), date, day, session, saveSession,
  );
  const deviceKey = workoutDeviceKey(accountId, plan.id, date);
  const [details, setDetails] = useState(() => readWorkoutDetails(deviceKey));
  const [deviceError, setDeviceError] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [swapIndex, setSwapIndex] = useState<number | null>(null);
  const preview = previewId ? plan.catalog[previewId] : null;
  const muscleFocus = previewId && preview ? getWorkoutMuscleFocus(previewId, preview.muscle) : [];
  const dialog = useRef<HTMLDialogElement>(null);
  const checked = countChecked(progress.slots) + checkedExtraSets(details, progress);
  const planned = progress.slots.reduce((total, slot, index) =>
    total + slot.sets.length + exerciseDetails(details, index, slot.exercise).extraSets.length, 0);
  const finished = progress.completed || details.finishedOnDevice;
  const { workouts, records, oldestPageDate, pending: historyPending, error: historyError, loadOlder, retry: retryHistory } = history;
  const previous = useMemo(() => previousPerformances(workouts, date), [date, workouts]);
  const needsEarlier = oldestPageDate !== null && progress.slots.some((slot, index) => {
    const key = plannedExerciseKey(plan.catalog[slot.exercise].name, day.slots[index].unit);
    const last = previous.get(key);
    return !last || last.date <= oldestPageDate;
  });

  useEffect(() => {
    if (needsEarlier && !historyPending && !historyError) loadOlder();
  }, [historyError, historyPending, loadOlder, needsEarlier]);

  useEffect(() => {
    if (preview && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [preview]);

  function saveDetails(next: WorkoutDeviceDetails) {
    setDetails(next);
    try {
      localStorage.setItem(deviceKey, JSON.stringify(next));
      setDeviceError(false);
      if (next.finishedOnDevice !== details.finishedOnDevice) onDeviceFinish();
      if (next.record !== details.record) onHistoryChange("device");
    } catch {
      setDeviceError(true);
    }
  }

  function updateDay(nextProgress: DayProgress, nextDetails = details, finish = finished) {
    const baseChecked = countChecked(nextProgress.slots);
    const extrasChecked = checkedExtraSets(nextDetails, nextProgress);
    const complete = finish && baseChecked + extrasChecked > 0;
    const remoteComplete = complete && baseChecked > 0;
    if (nextProgress !== progress || remoteComplete !== progress.completed) {
      update({ ...nextProgress, completed: remoteComplete });
    }
    const finishedOnDevice = complete && !remoteComplete;
    if (nextDetails !== details || (complete && details.record) || finishedOnDevice !== details.finishedOnDevice) {
      const record = complete && (nextDetails.elapsedMs > 0 || extrasChecked > 0)
        ? deviceWorkoutRecord(deviceKey, date, plan, day, nextProgress, nextDetails) : null;
      saveDetails({ ...nextDetails, finishedOnDevice, record });
    }
  }

  function updateSets(slotIndex: number, sets: PlannedSet[], entry: ReturnType<typeof exerciseDetails>,
    rest: WorkoutDeviceDetails["rest"] = details.rest) {
    const slot = progress.slots[slotIndex];
    const baseSets = sets.slice(0, slot.sets.length);
    const baseChanged = baseSets.some((set, index) => set !== slot.sets[index]);
    const nextProgress = baseChanged
      ? { ...progress, slots: progress.slots.map((current, index) => index === slotIndex ? { ...slot, sets: baseSets } : current) }
      : progress;
    updateDay(nextProgress, {
      ...details, rest, slots: { ...details.slots, [slotIndex]: { ...entry, extraSets: sets.slice(slot.sets.length) } },
    });
  }

  function substitute(slotIndex: number, exercise: string) {
    const previous = progress.slots[slotIndex];
    const target = day.slots[slotIndex];
    const entry = exerciseDetails(details, slotIndex, previous.exercise);
    if ((entry.extraSets.length || previous.sets.some((set) => set.checked || set.weightKg != null || set.count !== target.min)) &&
        !window.confirm("Replace this exercise and reset its set entries?")) return false;
    const slots = progress.slots.map((slot, index) => index === slotIndex ? { ...emptyDay(day).slots[slotIndex], exercise } : slot);
    const deviceSlots = { ...details.slots };
    delete deviceSlots[slotIndex];
    updateDay({ ...progress, slots }, {
      ...details, slots: deviceSlots, rest: details.rest?.slotIndex === slotIndex ? null : details.rest,
    });
    return true;
  }

  return (
    <section aria-labelledby="day-workout-title" className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-gray-600">{formatWorkoutDate(date)}</p>
          <h2 id="day-workout-title" className="text-2xl font-bold tracking-tight">{day.title}</h2>
        </div>
        <div className="text-right text-xs font-medium text-gray-600">
          <p>{day.slots.length} exercises · {day.minutes} min target</p>
          <p>{checked}/{planned} complete</p>
        </div>
      </header>

      {historyError && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-gray-600">Could not load earlier workout results.</p>
          <Button type="button" variant="outline" onClick={retryHistory}>Retry</Button>
        </div>
      )}

      {records.failed && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-gray-600">Could not load your personal records.</p>
          <Button type="button" variant="outline" onClick={records.refresh}>Retry</Button>
        </div>
      )}

      <WorkoutElapsed startedAt={details.startedAt} elapsedMs={details.elapsedMs} finished={finished}
        onStart={() => saveDetails({ ...details, startedAt: Date.now() })}
        onPause={() => saveDetails({ ...details, startedAt: null, elapsedMs: elapsedWorkoutMs(details, Date.now()) })} />

      <div className="flex flex-wrap gap-2">
        <WorkoutNumberEdit title="Weigh-in" label="Body weight (kg)" unit="kg" min={10} max={600} step={0.1}
          value={progress.bodyWeightKg} suggestion={profileWeight}
          onSave={(bodyWeightKg) => {
            if (bodyWeightKg !== progress.bodyWeightKg) updateDay({ ...progress, bodyWeightKg });
          }} />
        <WorkoutNumberEdit title="Cardio" label="Optional cardio (min)" unit="min" min={0.01} max={1440} step={0.01}
          value={progress.cardioMinutes ?? null}
          onSave={(cardioMinutes) => {
            if (cardioMinutes !== (progress.cardioMinutes ?? null)) updateDay({ ...progress, cardioMinutes });
          }} />
      </div>

      <div className="space-y-3">
        {day.slots.map((target, slotIndex) => {
          const slot = progress.slots[slotIndex];
          const exercise = plan.catalog[slot.exercise];
          const key = plannedExerciseKey(exercise.name, target.unit);
          const last = previous.get(key);
          const record = records.best.get(key);
          const entry = exerciseDetails(details, slotIndex, slot.exercise);
          const sets = [...slot.sets, ...entry.extraSets];
          const intervals = setIntervals(sets, entry.setTimes);
          const completed = sets.every(({ checked: done }) => done);
          const effort = bestCheckedEffort(sets, target.unit);
          const beatsRecord = effort !== null && records.loaded && (!record || compareEfforts(effort, record) > 0);
          const lastReady = last && (oldestPageDate === null || last.date > oldestPageDate) ? last : undefined;
          const weight = target.unit === "reps";
          const columns = weight
            ? sets.length > 1 ? "grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem]" : "grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)]"
            : sets.length > 1 ? "grid-cols-[3rem_minmax(0,1fr)_2.75rem]" : "grid-cols-[3rem_minmax(0,1fr)]";
          const canSwap = plan.catalog[target.exercise].alternatives.length > 0;
          const unit = target.unit === "seconds" ? "Seconds" : target.unit === "minutes" ? "Minutes" : "Reps";
          const available = sets.every(({ count }) => count != null && count > 0);
          const restHere = details.rest?.slotIndex === slotIndex ? details.rest : null;

          function changeSet(index: number, set: PlannedSet) {
            const nextSets = sets.map((row, position) => position === index ? set : row);
            if (sets[index].checked === set.checked) {
              updateSets(slotIndex, nextSets, entry);
              return;
            }
            const setTimes = { ...entry.setTimes };
            let rest = details.rest;
            if (set.checked) {
              const time = Date.now();
              setTimes[index] = time;
              const moreSets = nextSets.some(({ checked }) => !checked) || progress.slots.some((other, otherIndex) =>
                otherIndex !== slotIndex && [...other.sets, ...exerciseDetails(details, otherIndex, other.exercise).extraSets]
                  .some(({ checked }) => !checked));
              rest = target.rest > 0 && !finished && moreSets
                ? { slotIndex, setIndex: index, endsAt: time + target.rest * 1000 } : null;
            } else {
              delete setTimes[index];
              if (restHere?.setIndex === index) rest = null;
            }
            updateSets(slotIndex, nextSets, { ...entry, setTimes }, rest);
          }

          return (
            <article key={target.exercise} aria-labelledby={`planned-movement-${slotIndex}`}
              className="overflow-hidden rounded-xl border border-gray-200 bg-white">
              <div className="flex items-start gap-3 p-3 sm:p-4">
                <button type="button" aria-label={`Preview ${exercise.name}`} onClick={() => setPreviewId(slot.exercise)}
                  className="size-20 shrink-0 overflow-hidden rounded-lg border border-gray-100 bg-gray-100 focus-visible:ring-2 focus-visible:ring-tracker-deep sm:size-24">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={exercise.image} alt="" width={512} height={512} loading="lazy" className="aspect-square h-full w-full object-contain" />
                </button>
                <div className="min-w-0 flex-1">
                  <h3 id={`planned-movement-${slotIndex}`} className="text-base font-semibold leading-tight sm:text-lg">{exercise.name}</h3>
                  <p className="mt-1 text-xs text-gray-600">{exercise.muscle} · {exercise.equipment}</p>
                  <p className="mt-1.5 text-sm font-medium tabular-nums text-tracker-deep">
                    {setTarget({ ...target, perSide: target.perSide && slot.exercise === target.exercise })} <span className="text-xs font-normal text-gray-600">
                      · {target.rest ? `${target.rest}s rest` : "Rest as needed"}
                    </span>
                  </p>
                  {(beatsRecord || record || records.loaded) && (
                    <p className="mt-1 flex flex-wrap items-center gap-x-1 text-xs text-gray-600">
                      <Trophy aria-hidden="true" className="size-3.5 text-amber-600" />
                      {beatsRecord ? (
                        <>
                          <strong className="font-semibold tabular-nums text-emerald-700">New PR {formatEffort(effort)}</strong>
                          {record && <span>· was {formatEffort(record)}</span>}
                        </>
                      ) : record ? (
                        <>
                          PR <strong className="font-semibold tabular-nums text-gray-900">{formatEffort(record)}</strong>
                          · <time dateTime={record.date}>{formatWorkoutDate(record.date)}</time>
                        </>
                      ) : "No PR yet"}
                    </p>
                  )}
                  {lastReady && (
                    <p className="mt-1 text-xs text-gray-600">
                      Last time <strong className="font-semibold tabular-nums text-gray-900">
                        {formatPreviousPerformance(lastReady, target.unit)}
                      </strong> · <time dateTime={lastReady.date}>{formatWorkoutDate(lastReady.date)}</time>
                    </p>
                  )}
                </div>
              </div>

              <div className="relative border-y border-gray-100 px-3 sm:px-4">
                <details className="group">
                  <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 text-xs font-medium text-gray-700 [&::-webkit-details-marker]:hidden">
                    Form cues
                    <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180 motion-safe:transition-transform" />
                  </summary>
                  <p className="pb-2 text-sm text-gray-700">{exercise.cue}</p>
                </details>
                {canSwap && (
                  <Button type="button" variant="ghost" aria-label={`Swap ${exercise.name}`} onClick={() => setSwapIndex(slotIndex)}
                    className="absolute right-1 top-0 min-h-11 gap-1 px-2 text-xs text-tracker-deep sm:right-2">
                    <Repeat2 aria-hidden="true" /> Swap exercise
                  </Button>
                )}
              </div>

              <div className="space-y-1 px-3 py-2 sm:px-4">
                <div aria-hidden="true" className={cn("grid gap-2 px-1 text-xs font-medium text-gray-600", columns)}>
                  <span>{target.unit === "minutes" && sets.length === 1 ? "Done" : "Set"}</span><span>{unit}</span>{weight && <span>Load (kg)</span>}
                </div>
                {sets.map((set, setIndex) => (
                  <div key={setIndex} className={cn(
                    "grid items-center gap-2 rounded-lg px-1 py-0.5",
                    columns,
                    set.checked && "bg-tracker-mist"
                  )}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-1 text-xs">
                      {(target.unit !== "minutes" || sets.length > 1) && <span aria-hidden="true" className="w-3 text-center">{setIndex + 1}</span>}
                      <input type="checkbox" className="size-5 accent-tracker-deep" checked={set.checked}
                        disabled={set.count == null || set.count <= 0}
                        aria-label={`Complete ${exercise.name} set ${setIndex + 1}`}
                        onChange={(event) => changeSet(setIndex, { ...set, checked: event.currentTarget.checked })} />
                    </label>
                    <Input type="number" inputMode={weight ? "numeric" : "decimal"} min={0}
                      max={weight ? 1000 : target.unit === "seconds" ? 7200 : 1440}
                      step={weight ? 1 : 0.01}
                      value={set.count ?? ""}
                      aria-label={`${exercise.name} set ${setIndex + 1} ${unit.toLowerCase()}`}
                      onChange={(event) => {
                        const input = event.currentTarget;
                        if (input.value !== "" && !input.validity.valid) return;
                        const count = input.value === "" ? null : input.valueAsNumber;
                        changeSet(setIndex, { ...set, count, checked: set.checked && count != null && count > 0 });
                      }} />
                    {weight && (
                      <Input type="number" inputMode="decimal" min={0} max={2000} step={0.01}
                        placeholder="—" value={set.weightKg ?? ""}
                        aria-label={`${exercise.name} set ${setIndex + 1} load in kg`}
                        onChange={(event) => {
                          const input = event.currentTarget;
                          if (input.value === "" || input.validity.valid) {
                            changeSet(setIndex, { ...set, weightKg: input.value === "" ? null : input.valueAsNumber });
                          }
                        }} />
                    )}
                    {setIndex > 0 && !set.checked && (
                      <Button type="button" variant="ghost" size="icon" className="size-11 text-tracker-deep"
                        aria-label={`Copy ${exercise.name} set ${setIndex} to set ${setIndex + 1}`} title="Copy previous set"
                        disabled={sets[setIndex - 1].count == null}
                        onClick={() => {
                          const { count, weightKg } = sets[setIndex - 1];
                          changeSet(setIndex, { ...set, count, weightKg });
                        }}>
                        <Copy aria-hidden="true" />
                      </Button>
                    )}
                    {intervals[setIndex] !== undefined && (
                      <p className="col-span-full pl-1 text-xs text-gray-600">
                        Since previous set · {formatWorkoutTimer(intervals[setIndex])}
                      </p>
                    )}
                  </div>
                ))}
                <div className="flex flex-wrap items-center gap-x-2">
                  <Button type="button" variant="ghost" className="min-h-11 gap-1 px-1.5 text-tracker-deep"
                    aria-label={`Add set for ${exercise.name}`} disabled={sets.length >= 30} onClick={() => {
                      const previous = sets.at(-1);
                      updateSets(slotIndex, [...sets, { count: previous?.count ?? target.min,
                        weightKg: previous?.weightKg ?? null, checked: false }], entry);
                    }}>
                    <Plus aria-hidden="true" /> Add set
                  </Button>
                  {lastReady && !completed && (
                    <Button type="button" variant="ghost" className="min-h-11 gap-1 px-1.5 text-tracker-deep"
                      aria-label={`Copy last time's sets for ${exercise.name}`}
                      onClick={() => updateSets(slotIndex, copyPreviousSets(sets, lastReady, target.unit), entry)}>
                      <History aria-hidden="true" /> Copy last time
                    </Button>
                  )}
                  {entry.extraSets.length > 0 && (
                    <Button type="button" variant="ghost" className="min-h-11 px-1.5 text-xs text-gray-600"
                      aria-label={`Remove last extra set for ${exercise.name}`} onClick={() => {
                        const index = sets.length - 1;
                        const setTimes = { ...entry.setTimes };
                        delete setTimes[index];
                        updateSets(slotIndex, sets.slice(0, -1), { ...entry, setTimes },
                          restHere && (restHere.setIndex === index || sets.slice(0, -1).every(({ checked }) => checked)) ? null : details.rest);
                      }}>
                      Remove extra set
                    </Button>
                  )}
                  {sets.length > 1 && (
                    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 px-1 text-xs text-gray-700">
                      <input type="checkbox" className="size-4 accent-tracker-deep"
                        checked={completed} disabled={!available && !completed}
                        onChange={(event) => {
                          const done = event.currentTarget.checked;
                          updateSets(slotIndex, sets.map((set) => set.checked === done ? set : { ...set, checked: done }),
                            { ...entry, setTimes: {} }, done || restHere ? null : details.rest);
                        }} />
                      All {exercise.name} sets done
                    </label>
                  )}
                </div>
                {restHere && sets[restHere.setIndex]?.checked && checked < planned && !finished && (
                  <WorkoutRest endsAt={restHere.endsAt} onDismiss={() => saveDetails({ ...details, rest: null })} />
                )}
              </div>
            </article>
          );
        })}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-3 sm:sticky sm:bottom-[calc(4rem+env(safe-area-inset-bottom))] sm:z-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-xs text-gray-600">
            {status === "syncing" ? "Saving…" : dirty ? "Changes pending" : details.finishedOnDevice
              ? "Workout saved on this device" : session ? "Progress saved" : checked ? "Sets saved on this device" : "Check off sets to begin"}
          </p>
          <Button type="button" disabled={!checked || conflict !== undefined}
            variant={finished ? "outline" : "default"}
            className={cn(!finished && "bg-tracker-deep text-white hover:bg-tracker-deep/90")}
            onClick={() => updateDay(progress, {
              ...details, startedAt: null, elapsedMs: elapsedWorkoutMs(details, Date.now()), rest: null,
            }, !finished)}>
            {finished ? <><Check aria-hidden="true" /> Reopen workout</> : "Finish workout"}
          </Button>
        </div>
        {conflict !== undefined ? (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p role="alert" className="basis-full text-sm text-red-700">A newer copy was saved. Choose which version to keep.</p>
            <Button type="button" variant="outline" onClick={() => {
              saveDetails({ ...details, record: null, finishedOnDevice: false, rest: null });
              resolveConflict(false);
            }}>Use saved copy</Button>
            <Button type="button" variant="outline" onClick={() => resolveConflict(true)}>Keep my edits</Button>
          </div>
        ) : status === "error" && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-red-700">Could not save progress.</p>
            <Button type="button" variant="outline" onClick={retry}>Retry</Button>
          </div>
        )}
        {deviceError && <p role="alert" className="mt-2 text-sm text-red-700">Could not save extra sets or timing on this device.</p>}
      </div>

      {swapIndex !== null && (
        <WorkoutExerciseSwap plan={plan} target={day.slots[swapIndex]} selected={progress.slots[swapIndex].exercise}
          others={progress.slots.filter((_, index) => index !== swapIndex).map(({ exercise }) => exercise)}
          records={records} onSelect={(id) => substitute(swapIndex, id)} onClose={() => setSwapIndex(null)} />
      )}

      {preview && (
        <dialog ref={dialog} onClose={() => setPreviewId(null)} aria-labelledby="exercise-preview-title"
          className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl bg-white p-4 text-gray-950 backdrop:bg-slate-950/60">
          <div className="flex items-center justify-between gap-3">
            <h2 id="exercise-preview-title" className="text-lg font-semibold">{preview.name}</h2>
            <Button type="button" variant="ghost" size="icon" aria-label="Close exercise preview" onClick={() => dialog.current?.close()}>
              <X aria-hidden="true" />
            </Button>
          </div>
          <div className={cn("mt-3 grid gap-2", preview.preview.length > 1 && "grid-cols-2")}>
            {preview.preview.map((file, index) => (
              <figure key={file}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={file} alt={`${preview.name} ${preview.preview.length === 1 ? "position" : index === 0 ? "start" : "finish"}`}
                  width={512} height={512} className="aspect-square w-full rounded-lg object-contain" />
                {preview.preview.length > 1 && <figcaption className="mt-1 text-center text-xs">{index === 0 ? "Start" : "Finish"}</figcaption>}
              </figure>
            ))}
          </div>
          {muscleFocus.length > 0 && (
            <figure className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
              <figcaption className="mb-2 flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="font-semibold">{preview.muscle === "Cardio" ? "Muscles used" : "Muscle focus"}</span>
                {preview.muscle !== "Cardio" && !muscleFocus.some(({ label }) => label === preview.muscle) && (
                  <span className="text-xs text-gray-600">{preview.muscle}</span>
                )}
              </figcaption>
              <ul className="flex flex-wrap gap-3">
                {muscleFocus.map(({ label, image }) => (
                  <li key={image} className="w-20 text-center text-[11px] leading-tight sm:w-24">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image} alt="" width={128} height={128}
                      className="aspect-square w-full rounded-md object-contain" />
                    <span className="mt-1 block text-gray-700">{label}</span>
                  </li>
                ))}
              </ul>
            </figure>
          )}
          <p className="mt-3 text-sm text-gray-700">{preview.cue}</p>
        </dialog>
      )}
    </section>
  );
}
