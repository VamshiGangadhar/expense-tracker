"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatWorkoutNumber } from "@/lib/workouts";
import WorkoutEditDialog from "./workout-edit-dialog";

export default function WorkoutNumberEdit({ title, label, unit, value, min, max, step, suggestion, onSave }: {
  title: string;
  label: string;
  unit: string;
  value: number | null;
  min: number;
  max: number;
  step: number;
  suggestion?: number | null;
  onSave: (value: number | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState("");
  const input = useRef<HTMLInputElement>(null);

  function save(close: () => void) {
    if (!input.current?.reportValidity()) return;
    onSave(amount === "" ? null : Number(amount));
    close();
  }

  return (
    <>
      <Button type="button" variant="outline" className="min-h-10 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
        aria-label={value === null ? `Add ${title.toLowerCase()}` : `Edit ${title.toLowerCase()}`}
        onClick={() => { setAmount(value === null ? "" : String(value)); setEditing(true); }}>
        {value === null ? `Add ${title.toLowerCase()}` : `${title} · ${formatWorkoutNumber(value)} ${unit}`}
      </Button>
      {editing && <WorkoutEditDialog title={title} onClose={() => setEditing(false)}>
        {(close) => (
          <div className="space-y-3">
            <label className="block text-sm font-medium">
              {label}
              <Input ref={input} type="number" inputMode="decimal" min={min} max={max} step={step} value={amount}
                className="mt-1 dark:border-slate-700 dark:bg-slate-950"
                onChange={(event) => setAmount(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") { event.preventDefault(); save(close); }
                }} />
            </label>
            {suggestion != null && (
              <Button type="button" variant="ghost" className="px-2 text-tracker-deep dark:text-sky-300" onClick={() => setAmount(String(suggestion))}>
                Use profile weight ({formatWorkoutNumber(suggestion)} {unit})
              </Button>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={close}>Cancel</Button>
              <Button type="button" className="bg-tracker-deep text-white hover:bg-tracker-deep/90" onClick={() => save(close)}>Save</Button>
            </div>
          </div>
        )}
      </WorkoutEditDialog>}
    </>
  );
}
