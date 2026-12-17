"use client";

import { ChevronDown, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatEffort, type WorkoutRecords } from "@/lib/workout-records";
import { formatWorkoutDate } from "@/lib/workouts";

export default function WorkoutPersonalRecords({ records }: { records: WorkoutRecords }) {
  const { best, loaded, failed, refresh } = records;
  const results = Array.from(best).sort(([, left], [, right]) => left.name.localeCompare(right.name));

  return (
    <details className="group rounded-xl border border-gray-200 bg-white px-3 sm:px-4">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden">
        <Trophy aria-hidden="true" className="size-4" /> Personal records
        <ChevronDown aria-hidden="true" className="ml-auto size-4 group-open:rotate-180 motion-safe:transition-transform" />
      </summary>
      {failed && (
        <div className="flex flex-wrap items-center gap-2 pb-3">
          <p role="alert" className="text-sm text-red-700">Could not load your personal records.</p>
          <Button type="button" variant="outline" onClick={refresh}>Retry</Button>
        </div>
      )}
      {results.length === 0 && !failed && (!loaded
        ? <p role="status" className="pb-3 text-sm">Loading records…</p>
        : <p className="pb-3 text-sm text-gray-600">Finish a workout to see your best sets.</p>)}
      {results.length > 0 && (
        <ul className="divide-y border-t text-sm">
          {results.map(([key, record]) => (
            <li key={key} className="flex flex-wrap items-center justify-between gap-1 py-2.5">
              <div><p className="font-medium">{record.name}</p><time dateTime={record.date} className="text-xs text-gray-600">{formatWorkoutDate(record.date)}</time></div>
              <p className="font-semibold tabular-nums text-tracker-deep">{formatEffort(record)}</p>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
