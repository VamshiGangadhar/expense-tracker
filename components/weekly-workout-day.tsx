"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import WorkoutNumberEdit from "./workout-number-edit";
import { cn } from "@/lib/utils";
import { formatWorkoutDate } from "@/lib/workouts";
import { getWorkoutMuscleFocus } from "@/lib/workout-muscle-focus";
import { useWeeklyWorkoutDay } from "@/lib/use-weekly-workout-day";
import {
  countChecked, emptyDay, setTarget, type PlanDay,
  type PlannedSession, type PlannedSet, type WeeklyPlan, type WorkoutSlot,
} from "@/lib/weekly-workouts";

const inputTheme = "dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

export default function WeeklyWorkoutDay({ accountId, plan, day, date, session, profileWeight, onSaved }: {
  accountId: string;
  plan: WeeklyPlan;
  day: PlanDay;
  date: string;
  session?: PlannedSession;
  profileWeight?: number | null;
  onSaved: (session: PlannedSession) => void;
}) {
  const { progress, update, dirty, status, conflict, resolveConflict, retry } = useWeeklyWorkoutDay(
    `weekly-workout:${accountId}:${plan.id}:${date}`, date, day, session, onSaved,
  );
  const [previewId, setPreviewId] = useState<string | null>(null);
  const preview = previewId ? plan.catalog[previewId] : null;
  const muscleFocus = previewId && preview ? getWorkoutMuscleFocus(previewId, preview.muscle) : [];
  const dialog = useRef<HTMLDialogElement>(null);
  const checked = countChecked(progress.slots);
  const planned = day.slots.reduce((total, slot) => total + slot.sets, 0);

  useEffect(() => {
    if (preview && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [preview]);

  function updateSlot(index: number, slot: WorkoutSlot) {
    const slots = progress.slots.map((current, slotIndex) => slotIndex === index ? slot : current);
    update({ ...progress, slots, completed: progress.completed && countChecked(slots) > 0 });
  }

  function substitute(slotIndex: number, exercise: string) {
    const previous = progress.slots[slotIndex];
    const target = day.slots[slotIndex];
    if (previous.sets.some((set) => set.checked || set.weightKg != null || set.count !== target.min) &&
        !window.confirm("Replace this exercise and reset its set entries?")) return;
    updateSlot(slotIndex, { ...emptyDay(day).slots[slotIndex], exercise });
  }

  return (
    <section aria-labelledby="day-workout-title" className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-gray-600 dark:text-slate-400">{formatWorkoutDate(date)}</p>
          <h2 id="day-workout-title" className="text-2xl font-bold tracking-tight">{day.title}</h2>
        </div>
        <div className="text-right text-xs font-medium text-gray-600 dark:text-slate-400">
          <p>{day.slots.length} exercises · {day.minutes} min target</p>
          <p>{checked}/{planned} complete</p>
        </div>
      </header>

      <div className="flex flex-wrap gap-2">
        <WorkoutNumberEdit title="Weigh-in" label="Body weight (kg)" unit="kg" min={10} max={600} step={0.1}
          value={progress.bodyWeightKg} suggestion={profileWeight}
          onSave={(bodyWeightKg) => {
            if (bodyWeightKg !== progress.bodyWeightKg) update({ ...progress, bodyWeightKg });
          }} />
        <WorkoutNumberEdit title="Cardio" label="Optional cardio (min)" unit="min" min={0.01} max={1440} step={0.01}
          value={progress.cardioMinutes ?? null}
          onSave={(cardioMinutes) => {
            if (cardioMinutes !== (progress.cardioMinutes ?? null)) update({ ...progress, cardioMinutes });
          }} />
      </div>

      <div className="space-y-3">
        {day.slots.map((target, slotIndex) => {
          const slot = progress.slots[slotIndex];
          const exercise = plan.catalog[slot.exercise];
          const completed = slot.sets.every(({ checked: done }) => done);
          const choices = [target.exercise, ...plan.catalog[target.exercise].alternatives];
          const unit = target.unit === "seconds" ? "Seconds" : target.unit === "minutes" ? "Minutes" : "Reps";
          const weight = target.unit === "reps";
          const available = slot.sets.every(({ count }) => count != null && count > 0);

          function changeSet(index: number, set: PlannedSet) {
            updateSlot(slotIndex, { ...slot, sets: slot.sets.map((row, position) => position === index ? set : row) });
          }

          return (
            <article key={target.exercise} aria-labelledby={`planned-movement-${slotIndex}`}
              className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-start gap-3 p-3 sm:p-4">
                <button type="button" aria-label={`Preview ${exercise.name}`} onClick={() => setPreviewId(slot.exercise)}
                  className="size-20 shrink-0 overflow-hidden rounded-lg border border-gray-100 bg-gray-100 focus-visible:ring-2 focus-visible:ring-tracker-deep dark:border-slate-700 sm:size-24">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={exercise.image} alt="" width={512} height={512} loading="lazy" className="aspect-square h-full w-full object-contain" />
                </button>
                <div className="min-w-0 flex-1">
                  <h3 id={`planned-movement-${slotIndex}`} className="text-base font-semibold leading-tight sm:text-lg">{exercise.name}</h3>
                  <p className="mt-1 text-xs text-gray-600 dark:text-slate-400">{exercise.muscle} · {exercise.equipment}</p>
                  <p className="mt-1.5 text-sm font-medium tabular-nums text-tracker-deep dark:text-sky-300">
                    {setTarget(target)} <span className="text-xs font-normal text-gray-600 dark:text-slate-400">
                      · {target.rest ? `${target.rest}s rest` : "Rest as needed"}
                    </span>
                  </p>
                </div>
              </div>

              <details className="group border-y border-gray-100 px-3 dark:border-slate-800 sm:px-4">
                <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-gray-700 dark:text-slate-300 [&::-webkit-details-marker]:hidden">
                  {choices.length > 1 ? "Form and substitutions" : "Form cues"}
                  <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180 motion-safe:transition-transform" />
                </summary>
                <p className="pb-2 text-sm text-gray-700 dark:text-slate-300">{exercise.cue}</p>
                {choices.length > 1 && (
                  <label className="mb-3 block text-xs font-medium">
                    Substitute exercise
                    <select value={slot.exercise} onChange={(event) => substitute(slotIndex, event.currentTarget.value)}
                      className="mt-1 block min-h-11 w-full rounded-md border bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                      {choices.map((id) => <option key={id} value={id}>{plan.catalog[id].name}</option>)}
                    </select>
                  </label>
                )}
              </details>

              <div className="space-y-1 px-3 py-2 sm:px-4">
                <div aria-hidden="true" className={cn(
                  "grid gap-2 px-1 text-xs font-medium text-gray-600 dark:text-slate-400",
                  weight ? "grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)]" : "grid-cols-[3rem_minmax(0,1fr)]"
                )}>
                  <span>{target.unit === "minutes" ? "Done" : "Set"}</span><span>{unit}</span>{weight && <span>Load (kg)</span>}
                </div>
                {slot.sets.map((set, setIndex) => (
                  <div key={setIndex} className={cn(
                    "grid items-center gap-2 rounded-lg px-1 py-0.5",
                    weight ? "grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)]" : "grid-cols-[3rem_minmax(0,1fr)]",
                    set.checked && "bg-tracker-mist dark:bg-sky-950"
                  )}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-1 text-xs">
                      {target.unit !== "minutes" && <span aria-hidden="true" className="w-3 text-center">{setIndex + 1}</span>}
                      <input type="checkbox" className="size-5 accent-tracker-deep dark:accent-sky-400" checked={set.checked}
                        disabled={set.count == null || set.count <= 0}
                        aria-label={`Complete ${exercise.name} set ${setIndex + 1}`}
                        onChange={(event) => changeSet(setIndex, { ...set, checked: event.currentTarget.checked })} />
                    </label>
                    <Input type="number" inputMode={weight ? "numeric" : "decimal"} min={0}
                      max={weight ? 1000 : target.unit === "seconds" ? 7200 : 1440}
                      step={weight ? 1 : 0.01}
                      value={set.count ?? ""} className={inputTheme}
                      aria-label={`${exercise.name} set ${setIndex + 1} ${unit.toLowerCase()}`}
                      onChange={(event) => {
                        const input = event.currentTarget;
                        if (input.value !== "" && !input.validity.valid) return;
                        const count = input.value === "" ? null : input.valueAsNumber;
                        changeSet(setIndex, { ...set, count, checked: set.checked && count != null && count > 0 });
                      }} />
                    {weight && (
                      <Input type="number" inputMode="decimal" min={0} max={2000} step={0.01}
                        placeholder="—" value={set.weightKg ?? ""} className={inputTheme}
                        aria-label={`${exercise.name} set ${setIndex + 1} load in kg`}
                        onChange={(event) => {
                          const input = event.currentTarget;
                          if (input.value === "" || input.validity.valid) {
                            changeSet(setIndex, { ...set, weightKg: input.value === "" ? null : input.valueAsNumber });
                          }
                        }} />
                    )}
                  </div>
                ))}
                {slot.sets.length > 1 && (
                  <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 px-1 text-xs text-gray-700 dark:text-slate-300">
                    <input type="checkbox" className="size-4 accent-tracker-deep dark:accent-sky-400"
                      checked={completed} disabled={!available && !completed}
                      onChange={(event) => {
                        const done = event.currentTarget.checked;
                        updateSlot(slotIndex, { ...slot, sets: slot.sets.map((set) => ({ ...set, checked: done })) });
                      }} />
                    All {exercise.name} sets done
                  </label>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900 sm:sticky sm:bottom-[calc(4rem+env(safe-area-inset-bottom))] sm:z-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-xs text-gray-600 dark:text-slate-300">
            {status === "syncing" ? "Saving…" : status === "saved" && !dirty ? "Progress saved" : dirty ? "Changes pending" : session ? "Progress saved" : "Check off sets to begin"}
          </p>
          <Button type="button" disabled={!checked || conflict !== undefined}
            variant={progress.completed ? "outline" : "default"}
            className={cn(!progress.completed && "bg-tracker-deep text-white hover:bg-tracker-deep/90", progress.completed && "dark:border-slate-700 dark:bg-slate-950")}
            onClick={() => update({ ...progress, completed: !progress.completed })}>
            {progress.completed ? <><Check aria-hidden="true" /> Reopen workout</> : "Finish workout"}
          </Button>
        </div>
        {conflict !== undefined ? (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p role="alert" className="basis-full text-sm text-red-700 dark:text-red-300">A newer copy was saved. Choose which version to keep.</p>
            <Button type="button" variant="outline" onClick={() => resolveConflict(false)}>Use saved copy</Button>
            <Button type="button" variant="outline" onClick={() => resolveConflict(true)}>Keep my edits</Button>
          </div>
        ) : status === "error" && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">Could not save progress.</p>
            <Button type="button" variant="outline" onClick={retry}>Retry</Button>
          </div>
        )}
      </div>

      {preview && (
        <dialog ref={dialog} onClose={() => setPreviewId(null)} aria-labelledby="exercise-preview-title"
          className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-xl bg-white p-4 text-gray-950 backdrop:bg-slate-950/60 dark:bg-slate-900 dark:text-slate-50">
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
            <figure className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-slate-700 dark:bg-slate-950">
              <figcaption className="mb-2 flex flex-wrap items-baseline gap-x-2 text-sm">
                <span className="font-semibold">{preview.muscle === "Cardio" ? "Muscles used" : "Muscle focus"}</span>
                {preview.muscle !== "Cardio" && !muscleFocus.some(({ label }) => label === preview.muscle) && (
                  <span className="text-xs text-gray-600 dark:text-slate-300">{preview.muscle}</span>
                )}
              </figcaption>
              <ul className="flex flex-wrap gap-3">
                {muscleFocus.map(({ label, image }) => (
                  <li key={image} className="w-20 text-center text-[11px] leading-tight sm:w-24">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image} alt="" width={128} height={128}
                      className="aspect-square w-full rounded-md object-contain" />
                    <span className="mt-1 block text-gray-700 dark:text-slate-200">{label}</span>
                  </li>
                ))}
              </ul>
            </figure>
          )}
          <p className="mt-3 text-sm text-gray-700 dark:text-slate-300">{preview.cue}</p>
        </dialog>
      )}
    </section>
  );
}
