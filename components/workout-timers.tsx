"use client";

import { useEffect, useState } from "react";
import { Pause, Play, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { elapsedWorkoutMs, formatWorkoutTimer } from "@/lib/workout-device-details";

function useClock(running: boolean, until?: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const current = Date.now();
    setNow(current);
    if (until !== undefined && current >= until) return;
    const interval = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (until !== undefined && time >= until) window.clearInterval(interval);
    }, 250);
    return () => window.clearInterval(interval);
  }, [running, until]);
  return now;
}

export function WorkoutElapsed({ startedAt, elapsedMs, finished, onStart, onPause }: {
  startedAt: number | null;
  elapsedMs: number;
  finished: boolean;
  onStart: () => void;
  onPause: () => void;
}) {
  const running = startedAt !== null;
  const now = useClock(running);
  const showTime = running || elapsedMs > 0;
  if (finished && !showTime) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-gray-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
      {showTime && (
        <div className="flex min-w-28 items-center gap-2">
          <Timer aria-hidden="true" className="size-5 text-tracker-deep dark:text-sky-300" />
          <div>
            <p className="text-xs font-medium text-gray-600 dark:text-slate-400">Workout time</p>
            <p role="timer" aria-label="Workout time" className="text-lg font-semibold tabular-nums">
              {formatWorkoutTimer(Math.floor(elapsedWorkoutMs({ startedAt, elapsedMs }, now) / 1000))}
            </p>
          </div>
        </div>
      )}
      {!finished && (running ? (
        <Button type="button" variant="outline" className="min-h-11 dark:border-slate-700 dark:bg-slate-950" onClick={onPause}>
          <Pause aria-hidden="true" /> Pause timer
        </Button>
      ) : (
        <Button type="button" className="min-h-11 bg-tracker-deep hover:bg-tracker-deep/90" onClick={onStart}>
          <Play aria-hidden="true" /> {showTime ? "Resume workout" : "Start workout"}
        </Button>
      ))}
    </div>
  );
}

export function WorkoutRest({ endsAt, onDismiss }: { endsAt: number; onDismiss: () => void }) {
  const now = useClock(true, endsAt);
  const remaining = Math.max(0, Math.ceil((endsAt - now) / 1000));
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg bg-tracker-mist px-3 py-1 text-tracker-deep dark:bg-sky-950 dark:text-sky-200">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Timer aria-hidden="true" className="size-4" />
        {remaining ? (
          <>
            <span>Rest</span>
            <span role="timer" aria-label="Rest remaining" className="tabular-nums">{formatWorkoutTimer(remaining)}</span>
          </>
        ) : <span role="status">Rest complete</span>}
      </div>
      <Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={onDismiss}>
        {remaining ? "Skip rest" : "Dismiss"}
      </Button>
    </div>
  );
}
