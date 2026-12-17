"use client";

import { Check } from "lucide-react";
import WorkoutEditDialog from "./workout-edit-dialog";
import { cn } from "@/lib/utils";
import type { PlanSlot, WeeklyPlan } from "@/lib/weekly-workouts";
import { plannedExerciseKey } from "@/lib/workout-insights";
import { formatEffort, type WorkoutRecords } from "@/lib/workout-records";

export default function WorkoutExerciseSwap({ plan, target, selected, others, records, onSelect, onClose }: {
  plan: WeeklyPlan;
  target: PlanSlot;
  selected: string;
  others: string[];
  records: WorkoutRecords;
  onSelect: (exercise: string) => boolean;
  onClose: () => void;
}) {
  const choices = [target.exercise, ...plan.catalog[target.exercise].alternatives];

  return (
    <WorkoutEditDialog title={`Swap ${plan.catalog[selected].name}`} onClose={onClose}>
      {(close) => (
        <ul className="space-y-2">
          {choices.map((id) => {
            const exercise = plan.catalog[id];
            const record = records.best.get(plannedExerciseKey(exercise.name, target.unit));
            const note = [id === target.exercise && "Planned", others.includes(id) && "Also in this workout"].filter(Boolean).join(" · ");
            return (
              <li key={id}>
                <button type="button" aria-pressed={id === selected}
                  onClick={() => { if (id === selected || onSelect(id)) close(); }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg border p-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-tracker-deep",
                    id === selected ? "border-tracker-deep bg-tracker-mist" : "border-gray-200 hover:bg-gray-50",
                  )}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={exercise.image} alt="" width={512} height={512} loading="lazy"
                    className="size-14 shrink-0 rounded-md bg-gray-100 object-contain" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-tight">{exercise.name}</span>
                    <span className="mt-0.5 block text-xs text-gray-600">{exercise.equipment}</span>
                    <span className="mt-0.5 block text-xs tabular-nums text-gray-600">
                      {record ? <>PR <strong className="font-semibold text-gray-900">{formatEffort(record)}</strong></>
                        : records.loaded && "No PR yet"}
                      {note && <span className="text-tracker-deep">{(record || records.loaded) && " · "}{note}</span>}
                    </span>
                  </span>
                  {id === selected && <Check aria-hidden="true" className="size-4 shrink-0 text-tracker-deep" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </WorkoutEditDialog>
  );
}
