"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { getHabitBreakdown, getHabitStreak, type HabitEntries } from "@/lib/habits";

const periods = [7, 30] as const;

function dayCount(days: number) {
  return `${days} ${days === 1 ? "day" : "days"}`;
}

type HabitHistoryProps = {
  entries: HabitEntries;
  today: string;
  studyMode: boolean;
  status: "loading" | "ready" | "error";
  onRetry: () => void;
};

export function HabitStreaks({ entries, today, studyMode, status, onRetry }: HabitHistoryProps) {
  const streaks = useMemo(() => [
    { label: "No-sugar streak", ...getHabitStreak(entries, today, "sweets") },
    {
      label: studyMode ? "Study goal streak" : "Reading streak",
      ...getHabitStreak(entries, today, studyMode ? "studyPortionCompleted" : "reading"),
    },
    { label: "Gym streak", ...getHabitStreak(entries, today, "gym") },
  ], [entries, today, studyMode]);

  return (
    <section aria-label="Habit streaks" className="mb-3 min-h-[68px] rounded-xl border border-tracker-sky/50 bg-tracker-mist sm:mb-4">
      {status === "loading" && <p role="status" className="px-3 py-3 text-sm text-gray-600 sm:px-5">Loading streaks…</p>}
      {status === "error" && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 px-3 py-2 sm:px-5">
          <p className="text-sm text-red-700">Could not load streaks.</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={onRetry}>Retry streaks</Button>
        </div>
      )}
      {status === "ready" && (
        <dl className="grid min-h-[66px] grid-cols-3 divide-x divide-tracker-sky/50">
          {streaks.map(({ label, current, longest }) => (
            <div key={label} className="flex min-w-0 flex-col px-2 py-2.5 sm:px-5">
              <dt className="text-xs font-semibold text-tracker-deep sm:text-sm">{label}</dt>
              <dd className="mt-auto flex flex-col gap-x-2 sm:flex-row sm:flex-wrap sm:items-baseline">
                <span className="text-lg font-semibold tabular-nums text-gray-900 sm:text-xl">{dayCount(current)}</span>
                <span className="text-xs tabular-nums text-gray-600">Best {dayCount(longest)}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export default function HabitAnalysis({ entries, today, studyMode, status, onRetry }: HabitHistoryProps) {
  const [period, setPeriod] = useState<(typeof periods)[number]>(30);
  const { daysLogged, habits } = useMemo(() => getHabitBreakdown(entries, today, period, studyMode), [entries, period, today, studyMode]);

  return (
    <section aria-labelledby="habit-analysis" className="mt-5 rounded-xl border border-gray-200 bg-white">
      <h2
        id="habit-analysis"
        tabIndex={-1}
        className="scroll-mt-4 rounded-t-xl px-3 pb-2 pt-3 text-base font-semibold text-gray-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tracker-deep sm:px-5 sm:pt-4"
      >
        Habits analysis
      </h2>
      {status === "loading" && <p role="status" className="px-3 pb-4 text-sm text-gray-600 sm:px-5">Loading analysis…</p>}
      {status === "error" && (
        <div className="flex flex-wrap items-center gap-3 px-3 pb-4 sm:px-5">
          <p role="alert" className="text-sm text-red-700">Could not load habit analysis.</p>
          <Button type="button" variant="outline" onClick={onRetry}>Retry analysis</Button>
        </div>
      )}
      {status === "ready" && (
        <>
          <p className="px-3 pb-3 text-xs leading-relaxed text-gray-600 sm:px-5">
            A “No” to “Ate sweets” counts as a no-sugar day. A blank answer today keeps yesterday’s streak. Earlier gaps break it.
          </p>
          <div className="border-t border-gray-200 px-3 pb-3 pt-2 sm:px-5 sm:pb-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <div>
                <h3 className="text-sm font-semibold text-gray-900 sm:text-base">Habit breakdown</h3>
                <p className="text-xs tabular-nums text-gray-600">{daysLogged} of {period} days logged</p>
              </div>
              <div role="group" aria-label="Breakdown period" className="flex divide-x divide-gray-200 rounded-lg border border-gray-200 bg-gray-50">
                {periods.map((days) => (
                  <button
                    key={days}
                    type="button"
                    aria-pressed={period === days}
                    onClick={() => setPeriod(days)}
                    className="relative min-h-11 px-2.5 text-sm font-medium text-gray-700 first:rounded-l-[7px] last:rounded-r-[7px] hover:bg-tracker-mist focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-tracker-deep aria-pressed:bg-tracker-deep aria-pressed:text-white"
                  >
                    {days} days
                  </button>
                ))}
              </div>
            </div>
            {daysLogged > 0 ? (
              <>
                <p className="mb-2 text-xs text-gray-600">Each bar uses the days you answered that habit.</p>
                <ul className="divide-y divide-gray-100">
                  {habits.map(({ key, label, met, answered }) => (
                    <li key={key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 py-2 sm:grid-cols-[10rem_minmax(0,1fr)_7rem] sm:gap-x-3">
                      <span className="text-sm font-medium text-gray-900">{label}</span>
                      <span className="text-right text-xs tabular-nums text-gray-600 sm:col-start-3 sm:row-start-1">
                        {answered ? `${met} of ${dayCount(answered)}` : "No answers"}
                      </span>
                      <div aria-hidden="true" className="col-span-2 h-1.5 overflow-hidden rounded-full bg-gray-100 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                        <div
                          className="h-full rounded-full bg-tracker-blue motion-safe:transition-[width]"
                          style={{ width: `${answered ? met / answered * 100 : 0}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="py-2 text-sm text-gray-600">Save a check-in to see your habit breakdown.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
