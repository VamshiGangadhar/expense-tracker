"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatWorkoutNumber, type BodyMeasurements } from "@/lib/workouts";
import WorkoutEditDialog from "./workout-edit-dialog";

export default function WorkoutMeasurements({ measurements, onSave }: {
  measurements: BodyMeasurements | null;
  onSave: (measurements: BodyMeasurements) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const currentHeight = measurements?.heightCm ?? null;
  const currentWeight = measurements?.bodyWeightKg ?? null;
  const heightCm = height ? Number(height) : null;
  const bodyWeightKg = weight ? Number(weight) : null;
  const dirty = heightCm !== currentHeight || bodyWeightKg !== currentWeight;

  async function save(event: FormEvent<HTMLFormElement>, close: () => void) {
    event.preventDefault();
    setStatus("saving");
    const saved = await onSave({ heightCm, bodyWeightKg });
    setStatus(saved ? "saved" : "error");
    if (saved) close();
  }

  return (
    <section id="workout-measurements" aria-labelledby="workout-measurements-heading"
      className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-gray-200 bg-white px-3 py-1.5 dark:border-slate-700 dark:bg-slate-900">
      <div>
        <h2 id="workout-measurements-heading" className="text-sm font-semibold">Body measurements</h2>
        <p className="text-xs tabular-nums text-gray-600 dark:text-slate-300">
          {currentHeight == null && currentWeight == null
            ? "Add height and body weight"
            : [
              currentHeight == null ? null : `${formatWorkoutNumber(currentHeight)} cm`,
              currentWeight == null ? null : `${formatWorkoutNumber(currentWeight)} kg`,
            ].filter(Boolean).join(" · ")}
        </p>
      </div>
      <Button type="button" variant="ghost" className="min-h-10 px-2 text-tracker-deep dark:text-sky-200"
        aria-label="Edit body measurements" onClick={() => {
          setHeight(currentHeight == null ? "" : String(currentHeight));
          setWeight(currentWeight == null ? "" : String(currentWeight));
          setStatus("idle");
          setEditing(true);
        }}>
        Edit
      </Button>
      {status === "saved" && <p role="status" className="sr-only">Measurements saved.</p>}
      {editing && <WorkoutEditDialog title="Body measurements" busy={status === "saving"} onClose={() => setEditing(false)}>
        {(close) => (
          <form onSubmit={(event) => save(event, close)}>
            <fieldset disabled={status === "saving"} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="text-sm font-medium">
                  Height (cm)
                  <Input type="number" min={30} max={300} step={0.1} inputMode="decimal" value={height}
                    className="mt-1 dark:border-slate-700 dark:bg-slate-950" onChange={(event) => setHeight(event.currentTarget.value)} />
                </label>
                <label className="text-sm font-medium">
                  Body weight (kg)
                  <Input type="number" min={10} max={600} step={0.1} inputMode="decimal" value={weight}
                    className="mt-1 dark:border-slate-700 dark:bg-slate-950" onChange={(event) => setWeight(event.currentTarget.value)} />
                </label>
              </div>
              {status === "error" && <p role="alert" className="text-sm text-red-700 dark:text-red-300">Could not save measurements. Try again.</p>}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={close}>Cancel</Button>
                <Button type="submit" disabled={!dirty || status === "saving"} className="bg-tracker-deep text-white hover:bg-tracker-deep/90">
                  {status === "saving" ? "Saving…" : "Save"}
                </Button>
              </div>
            </fieldset>
          </form>
        )}
      </WorkoutEditDialog>}
    </section>
  );
}
