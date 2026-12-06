"use client";

import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import API_CONFIG from "@/lib/api-config";
import { cn } from "@/lib/utils";
import { formatWorkoutNumber, localWorkoutDate, type BodyMeasurements } from "@/lib/workouts";
import { countChecked, planDateOffset, weekStart, type PlannedSession, type WorkoutWeek } from "@/lib/weekly-workouts";
import WeeklyWorkoutDay from "./weekly-workout-day";
import WorkoutMeasurements from "./workout-measurements";

const weekLabel = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
const displayDate = (date: string) => weekLabel.format(new Date(`${date}T00:00:00Z`));

export default function WeeklyWorkoutPlan({ measurements, initialDate, onMeasurementsChange }: {
  measurements: BodyMeasurements | null;
  initialDate?: string;
  onMeasurementsChange: (measurements: BodyMeasurements) => Promise<boolean>;
}) {
  const [selected, setSelected] = useState(() => initialDate ?? localWorkoutDate());
  const [week, setWeek] = useState<{ start: string; data: WorkoutWeek } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const start = weekStart(selected);
  const today = localWorkoutDate();

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    axios.get<WorkoutWeek>(`${API_CONFIG.BASE_URL}/api/workouts/schedule/week`, {
      params: { start },
      headers: { Authorization: `Bearer ${localStorage.getItem("expense_tracker_token")}` },
      timeout: 15000, signal: controller.signal,
    }).then(({ data }) => {
      if (!controller.signal.aborted) setWeek({ start, data });
    }).catch(() => {
      if (!controller.signal.aborted) setError("Could not load the weekly workout plan.");
    });
    return () => controller.abort();
  }, [attempt, start]);

  const onSaved = useCallback((session: PlannedSession) => {
    setWeek((current) => {
      if (!current || weekStart(session.date) !== current.start) return current;
      const known = current.data.sessions.find(({ date }) => date === session.date);
      if (known && known.revision > session.revision) return current;
      return {
        ...current,
        data: { ...current.data, sessions: [...current.data.sessions.filter(({ date }) => date !== session.date), session] },
      };
    });
  }, []);

  const current = week?.start === start ? week.data : null;
  const calendar = current?.plan.days.map((day, index) => {
    const date = planDateOffset(start, index);
    const session = current.sessions.find((entry) => entry.date === date);
    return { date, day, session };
  });
  const chosen = calendar?.find(({ date }) => date === selected);
  const daysDone = current?.sessions.filter(({ completed }) => completed).length ?? 0;
  const itemsDone = current?.sessions.reduce((total, session) => total + countChecked(session.slots), 0) ?? 0;
  const cardioMinutes = current?.sessions.reduce((total, session) => total + (session.cardioMinutes ?? 0), 0) ?? 0;
  const plannedItems = calendar?.reduce((total, { day }) => total + day.slots.reduce((count, target) => count + target.sets, 0), 0) ?? 0;
  const setsDone = calendar?.reduce((total, { day, session }) =>
    total + day.slots.reduce((count, target, index) => count + (target.unit === "minutes" ? 0 :
      session?.slots[index]?.sets.filter(({ checked }) => checked).length ?? 0), 0), 0) ?? 0;
  const percentage = plannedItems ? Math.round(itemsDone * 100 / plannedItems) : 0;

  return (
    <div className="space-y-5">
      <WorkoutMeasurements measurements={measurements} onSave={onMeasurementsChange} />
      <section aria-labelledby="weekly-workout-heading" className="space-y-3 rounded-xl border border-gray-200 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-900 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="weekly-workout-heading" className="text-lg font-semibold tracking-tight">Weekly split</h2>
            <p className="text-xs text-gray-600 dark:text-slate-400">{displayDate(start)} – {displayDate(planDateOffset(start, 6))}</p>
          </div>
          <div className="flex items-center gap-0.5">
            <Button type="button" variant="ghost" size="icon" aria-label="Previous week" className="dark:text-slate-200"
              onClick={() => setSelected(planDateOffset(selected, -7))}><ChevronLeft aria-hidden="true" /></Button>
            <Button type="button" variant="ghost" className="px-2 text-xs dark:text-slate-200" onClick={() => setSelected(today)}>Today</Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Next week" className="dark:text-slate-200"
              onClick={() => setSelected(planDateOffset(selected, 7))}><ChevronRight aria-hidden="true" /></Button>
          </div>
        </div>
        <p className="text-xs text-gray-600 dark:text-slate-400">Intermediate · Full gym · Hypertrophy and strength</p>

        {calendar ? (
          <>
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {calendar.map(({ date, day, session }) => {
                const active = date === selected;
                const finished = session?.completed === true;
                const started = Boolean(session && countChecked(session.slots));
                return (
                  <button key={date} type="button" aria-pressed={active} aria-current={date === today ? "date" : undefined}
                    aria-label={`${day.label}, ${displayDate(date)}: ${day.title}, ${finished ? "complete" : started ? "in progress" : "scheduled"}`}
                    onClick={() => setSelected(date)}
                    className={cn(
                      "flex min-h-[104px] min-w-0 flex-col items-center gap-1 rounded-lg border px-0.5 py-2 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-tracker-deep sm:px-2",
                      active ? "border-tracker-deep bg-tracker-mist text-tracker-deep dark:border-sky-400 dark:bg-sky-950 dark:text-sky-200"
                        : "border-gray-200 text-gray-900 hover:bg-gray-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800",
                      date === today && !active && "ring-1 ring-tracker-blue",
                    )}>
                    <span className="text-[10px] font-semibold sm:text-xs">{day.label.slice(0, 3)}</span>
                    <span className="text-base font-bold tabular-nums">{Number(date.slice(-2))}</span>
                    <span className="flex flex-1 flex-col items-center justify-start text-[8px] leading-tight text-gray-700 dark:text-slate-300 sm:text-xs">
                      {day.title.split(" + ").map((muscle) => <span key={muscle}>{muscle}</span>)}
                    </span>
                    <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full",
                      finished ? "bg-emerald-600 dark:bg-emerald-400" : started ? "bg-tracker-blue" : "bg-gray-300 dark:bg-slate-600")} />
                  </button>
                );
              })}
            </div>
            <dl className="grid grid-cols-3 divide-x divide-gray-200 border-t pt-3 text-center dark:divide-slate-700 dark:border-slate-700">
              <div><dt className="text-xs text-gray-600 dark:text-slate-400">Days finished</dt><dd className="text-lg font-bold tabular-nums">{daysDone}/7</dd></div>
              <div><dt className="text-xs text-gray-600 dark:text-slate-400">Sets done</dt><dd className="text-lg font-bold tabular-nums">{setsDone}</dd></div>
              <div><dt className="text-xs text-gray-600 dark:text-slate-400">Week progress</dt><dd className="text-lg font-bold tabular-nums">{percentage}%</dd></div>
            </dl>
            <div role="progressbar" aria-label="Weekly sets and timed activities completed"
              aria-valuemin={0} aria-valuenow={itemsDone} aria-valuemax={plannedItems}
              className="h-1.5 overflow-hidden rounded-full bg-tracker-mist dark:bg-slate-800">
              <div className="h-full rounded-full bg-tracker-blue motion-safe:transition-[width]"
                style={{ width: `${(itemsDone / plannedItems) * 100}%` }} />
            </div>
            {cardioMinutes > 0 && (
              <p className="text-center text-xs text-gray-600 dark:text-slate-300">
                Optional cardio · {formatWorkoutNumber(cardioMinutes)} min
              </p>
            )}
          </>
        ) : error ? (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>
            <Button type="button" variant="outline" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>
          </div>
        ) : <p role="status" className="py-4 text-sm text-gray-600 dark:text-slate-400">Loading workout plan…</p>}
      </section>

      {current && chosen && (
        <WeeklyWorkoutDay key={chosen.date} accountId={current.accountId} plan={current.plan} day={chosen.day}
          date={chosen.date} session={chosen.session} profileWeight={measurements?.bodyWeightKg} onSaved={onSaved} />
      )}
      {current && (
        <p className="px-1 text-xs text-gray-600 dark:text-slate-400">
          <a href="https://repdb.co" rel="nofollow noopener noreferrer" target="_blank" className="underline underline-offset-2">
            Exercise data by RepDB (repdb.co)
          </a>
        </p>
      )}
    </div>
  );
}
