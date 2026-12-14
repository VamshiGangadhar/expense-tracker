"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useWorkoutWeek } from "@/lib/use-workout-week";
import { planDateOffset, weekStart } from "@/lib/weekly-workouts";
import { weeklyMuscleSets, type WorkoutHistory } from "@/lib/workout-insights";
import { localWorkoutDate } from "@/lib/workouts";

const shortDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

export default function WorkoutMuscleCoverage({ history }: { history: WorkoutHistory }) {
  const thisWeek = weekStart(localWorkoutDate());
  const [start, setStart] = useState(thisWeek);
  const { week, failed, retry } = useWorkoutWeek(start);
  const { workouts, oldestPageDate, pending, error, loadOlder, retry: retryHistory } = history;
  const needsEarlier = Boolean(week && oldestPageDate && oldestPageDate >= start);

  useEffect(() => {
    if (needsEarlier && !pending && !error) loadOlder();
  }, [error, loadOlder, needsEarlier, pending]);

  const coverage = week ? weeklyMuscleSets(week, start, workouts) : null;
  const untrained = coverage?.rows.filter(({ logged }) => !logged).length ?? 0;
  const dateLabel = (date: string) => shortDate.format(new Date(`${date}T00:00:00Z`));

  return (
    <section aria-labelledby="muscle-coverage" className="space-y-3 rounded-xl border border-gray-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="muscle-coverage" className="text-xl font-semibold tracking-tight">Sets by muscle group</h2>
          <p className="text-xs text-gray-600 dark:text-slate-400">{dateLabel(start)} – {dateLabel(planDateOffset(start, 6))}</p>
        </div>
        <div className="flex items-center gap-0.5">
          <Button type="button" variant="ghost" size="icon" className="size-11 dark:text-slate-200"
            aria-label="Previous muscle coverage week" onClick={() => setStart(planDateOffset(start, -7))}>
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="size-11 dark:text-slate-200"
            aria-label="Next muscle coverage week" disabled={start >= thisWeek} onClick={() => setStart(planDateOffset(start, 7))}>
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>
      {coverage ? (
        <>
          {pending && needsEarlier && <p role="status" className="text-xs text-gray-600 dark:text-slate-400">Loading workout history for this week…</p>}
          {error && (
            <div className="flex flex-wrap items-center gap-2">
              <p role="alert" className="text-xs text-red-700 dark:text-red-300">Could not load the full workout history.</p>
              <Button type="button" variant="outline" size="sm" onClick={retryHistory}>Retry</Button>
            </div>
          )}
          {!needsEarlier && !error && (
            <p className="text-sm text-gray-700 dark:text-slate-300">
              {untrained === 0 ? "Every group has logged sets." : `${untrained} ${untrained === 1 ? "group has" : "groups have"} no logged sets.`}
            </p>
          )}
          <table className="w-full table-fixed text-sm">
            <thead className="text-xs text-gray-600 dark:text-slate-400">
              <tr className="border-b dark:border-slate-700">
                <th scope="col" className="w-3/5 py-2 text-left font-semibold">Muscle group</th>
                <th scope="col" className="py-2 text-right font-semibold">Planned</th>
                <th scope="col" className="py-2 text-right font-semibold">Logged</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
              {coverage.rows.map(({ label, planned, logged }) => (
                <tr key={label}>
                  <th scope="row" className="min-w-0 py-1.5 text-left font-medium">
                    {label}
                    {planned === 0 && <span className="ml-1.5 text-xs font-normal text-amber-800 dark:text-amber-300">Missing from split</span>}
                  </th>
                  <td className="py-1.5 text-right tabular-nums text-gray-600 dark:text-slate-300">{planned}</td>
                  <td className={`py-1.5 text-right font-semibold tabular-nums ${logged === 0 ? "text-amber-800 dark:text-amber-300" : "text-tracker-deep dark:text-sky-200"}`}>
                    {logged}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            Compound sets can count for more than one target. Cardio and mobility are excluded.
          </p>
          {coverage.unassigned > 0 && (
            <p className="text-xs text-gray-600 dark:text-slate-400">
              {coverage.unassigned} {coverage.unassigned === 1 ? "set has" : "sets have"} a custom exercise name with no muscle group.
            </p>
          )}
        </>
      ) : failed ? (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-red-700 dark:text-red-300">Could not load muscle coverage.</p>
          <Button type="button" variant="outline" onClick={retry}>Retry</Button>
        </div>
      ) : <p role="status" className="text-sm text-gray-600 dark:text-slate-400">Loading muscle coverage…</p>}
    </section>
  );
}
