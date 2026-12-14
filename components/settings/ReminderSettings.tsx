"use client";

import { type FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { androidHealthResume, requestReminders, type ReminderAction, type ReminderSchedule, type ReminderSchedules,
  type ReminderState } from "@/lib/android-health";

type ReminderKey = keyof ReminderSchedules;

const reminders = [
  { key: "water", label: "Drink water" },
  { key: "walking", label: "Go for a walk" },
] as const;

type ReminderDraft = { enabled: boolean; start: string; end: string; interval: string };
const offSchedule: ReminderSchedule = { start: "", end: "", intervalMinutes: 0 };

function reminderDraft(schedule: ReminderSchedule): ReminderDraft {
  return {
    enabled: Boolean(schedule.start),
    start: schedule.start,
    end: schedule.end,
    interval: schedule.intervalMinutes ? String(schedule.intervalMinutes) : "",
  };
}

function reminderDrafts(state: ReminderState): Record<ReminderKey, ReminderDraft> {
  return { water: reminderDraft(state.water), walking: reminderDraft(state.walking) };
}

function reminderSchedule(draft: ReminderDraft): ReminderSchedule {
  if (!draft.enabled) return offSchedule;
  return { start: draft.start, end: draft.end, intervalMinutes: Number(draft.interval) };
}

function keepsDailyTime(draft: ReminderDraft, schedule: ReminderSchedule) {
  return Boolean(schedule.start && !schedule.intervalMinutes &&
    draft.start === schedule.start && !draft.end && !draft.interval);
}

function minutesSinceMidnight(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export default function ReminderSettings() {
  const [available, setAvailable] = useState(false);
  const [state, setState] = useState<ReminderState | null>(null);
  const [draft, setDraft] = useState<Record<ReminderKey, ReminderDraft> | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!window.trackerReminders) return;
    setAvailable(true);
    let active = true;

    async function refresh() {
      try {
        const data = await requestReminders({ action: "status" });
        if (!active) return;
        setError("");
        setState(data);
        setDraft((current) => current ?? reminderDrafts(data));
      } catch (error) {
        if (active) setError(error instanceof Error ? error.message : "Could not load reminders.");
      }
    }

    void refresh();
    window.addEventListener(androidHealthResume, refresh);
    return () => {
      active = false;
      window.removeEventListener(androidHealthResume, refresh);
    };
  }, [attempt]);

  if (!available) return null;

  const hasReminders = Boolean(state?.water.start || state?.walking.start);
  const hasDailyTime = state && reminders.some(({ key }) => state[key].start && !state[key].intervalMinutes);
  const changed = draft && state && reminders.some(({ key }) => {
    const { start, end, intervalMinutes } = reminderSchedule(draft[key]);
    return start !== state[key].start || end !== state[key].end || intervalMinutes !== state[key].intervalMinutes;
  });

  function edit(key: ReminderKey, value: Partial<ReminderDraft>) {
    setSaved(false);
    setError("");
    setDraft((current) => current && { ...current, [key]: { ...current[key], ...value } });
  }

  async function update(action: ReminderAction) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const data = await requestReminders(action);
      setState(data);
      if (action.action === "save") {
        setDraft(reminderDrafts(data));
        setSaved(true);
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not update reminders.");
    } finally {
      setPending(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !state || !changed) return;
    for (const { key, label } of reminders) {
      const { start, end, intervalMinutes } = reminderSchedule(draft[key]);
      if (!draft[key].enabled || keepsDailyTime(draft[key], state[key])) continue;
      const windowMinutes = (minutesSinceMidnight(end) - minutesSinceMidnight(start) + 1440) % 1440;
      if (windowMinutes === 0) {
        setError(`${label} needs different start and end times.`);
        return;
      }
      if (intervalMinutes >= windowMinutes) {
        setError(`Set the ${label.toLowerCase()} interval shorter than its time range.`);
        return;
      }
    }
    void update({
      action: "save",
      water: reminderSchedule(draft.water),
      walking: reminderSchedule(draft.walking),
    });
  }

  return (
    <section aria-labelledby="reminders-heading" className="mb-4 rounded-lg border border-gray-200 bg-white p-4 sm:p-6">
      <h3 id="reminders-heading" className="mb-1 text-lg font-semibold">Daily reminders</h3>
      <p className="text-sm text-gray-600">Set a time range and repeat interval for each reminder.</p>
      <Link href="/water" className="mt-1 inline-flex min-h-10 items-center text-sm font-medium text-tracker-deep underline underline-offset-4">
        Open water log
      </Link>
      {hasDailyTime && (
        <p className="mt-2 text-sm text-gray-600">Your saved times are the start times. Add an end time and interval to make them repeat.</p>
      )}
      {error && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-red-700">{error}</p>
          {!state && <Button type="button" variant="outline" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>}
        </div>
      )}
      {!draft && !error && <p role="status" className="mt-2 text-sm text-gray-600">Loading reminders…</p>}
      {draft && state && (
        <form onSubmit={save} className="mt-3">
          <fieldset disabled={pending} className="divide-y divide-gray-100">
            {reminders.map(({ key, label }) => (
              <div key={key} className="py-2">
                <label className="flex min-h-11 items-center gap-3 font-medium text-gray-900">
                  <input type="checkbox" className="size-5 shrink-0 accent-tracker-deep"
                    checked={draft[key].enabled} onChange={(event) => edit(key, { enabled: event.target.checked })} />
                  {label}
                </label>
                {draft[key].enabled && (
                  <div className="grid grid-cols-2 gap-3 pb-2 sm:grid-cols-3">
                    <label className="min-w-0 text-sm font-medium text-gray-700">
                      Start time
                      <Input type="time" aria-label={`${label} start time`} className="mt-1 h-11 min-w-0 text-base"
                        required value={draft[key].start} onChange={(event) => edit(key, { start: event.target.value })} />
                    </label>
                    <label className="min-w-0 text-sm font-medium text-gray-700">
                      End time
                      <Input type="time" aria-label={`${label} end time`} className="mt-1 h-11 min-w-0 text-base"
                        required={!keepsDailyTime(draft[key], state[key])} value={draft[key].end}
                        onChange={(event) => edit(key, { end: event.target.value })} />
                    </label>
                    <label className="text-sm font-medium text-gray-700">
                      Repeat every (minutes)
                      <Input type="number" inputMode="numeric" aria-label={`${label} repeat interval in minutes`}
                        className="mt-1 h-11 text-base" min={1} max={1439} step={1}
                        required={!keepsDailyTime(draft[key], state[key])} value={draft[key].interval}
                        onChange={(event) => edit(key, { interval: event.target.value })} />
                    </label>
                  </div>
                )}
              </div>
            ))}
          </fieldset>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Button type="submit" className="min-h-11 bg-tracker-deep hover:bg-tracker-deep/90" disabled={!changed || pending}>
              Save reminders
            </Button>
            {saved && <p role="status" className="text-sm text-gray-600">Reminders saved.</p>}
          </div>
        </form>
      )}
      {hasReminders && state && !state.notificationsEnabled && (
        <div className="mt-3 rounded-md bg-tracker-mist p-3">
          <p className="text-sm text-gray-700">Allow My Tracker notifications in Android to receive reminders.</p>
          <Button type="button" variant="outline" className="mt-2 min-h-11" disabled={pending}
            onClick={() => void update({ action: "enableNotifications" })}>
            Enable notifications
          </Button>
        </div>
      )}
      {hasReminders && state?.notificationsEnabled && !state.exactAlarmsEnabled && (
        <div className="mt-3 rounded-md bg-tracker-mist p-3">
          <p className="text-sm text-gray-700">Allow exact alarms for more precise reminders. Android may delay short intervals while the phone is idle.</p>
          <Button type="button" variant="outline" className="mt-2 min-h-11" disabled={pending}
            onClick={() => void update({ action: "enableExactAlarms" })}>
            Allow exact alarms
          </Button>
        </div>
      )}
      {hasReminders && state?.notificationsEnabled && state.exactAlarmsEnabled && (
        <p className="mt-3 text-sm text-gray-600">Android may delay short intervals while the phone is idle.</p>
      )}
    </section>
  );
}
