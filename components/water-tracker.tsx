"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { Droplet, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { androidHealthResume, requestWater, type WaterAction, type WaterDrink, type WaterState } from "@/lib/android-health";

const ml = new Intl.NumberFormat();
const clock = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const volumeInput = { type: "number", inputMode: "numeric", min: 1, max: 2_147_483_647, step: 1 } as const;

function amountLabel(amount: number) {
  return `${ml.format(amount)} mL`;
}

function manualId() {
  return "manual-" + Array.from(crypto.getRandomValues(new Uint8Array(16)),
    (value) => value.toString(16).padStart(2, "0")).join("");
}

export default function WaterTracker({ accountId }: { accountId: string | null }) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [state, setState] = useState<WaterState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [drinkAmount, setDrinkAmount] = useState<string | null>(null);
  const [editingDrink, setEditingDrink] = useState<string | null>(null);
  const [settings, setSettings] = useState<{ serving: string; goal: string } | null>(null);
  const drinkField = useRef<HTMLInputElement>(null);
  const unsentDrink = useRef<{ id: string; amount: number } | null>(null);

  useEffect(() => {
    setAvailable(Boolean(window.trackerReminders));
    if (!accountId || !window.trackerReminders) return;
    let active = true;

    async function refresh(id: string) {
      try {
        const data = await requestWater(id, date, { action: "waterStatus" });
        if (active) {
          setState(data);
          setError("");
        }
      } catch (error) {
        if (active) setError(error instanceof Error ? error.message : "Could not load the water log.");
      }
    }

    const resume = () => void refresh(accountId);
    resume();
    window.addEventListener(androidHealthResume, resume);
    return () => {
      active = false;
      window.removeEventListener(androidHealthResume, resume);
    };
  }, [accountId, date, attempt]);

  const current = state && (date === null || state.date === date) ? state : null;

  async function update(action: WaterAction, success: string) {
    if (!accountId || busy) return false;
    setBusy(true);
    setError("");
    setSavedMessage("");
    try {
      setState(await requestWater(accountId, date, action));
      setSavedMessage(success);
      return true;
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the water log.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function clearDrinkForm() {
    setEditingDrink(null);
    setDrinkAmount(null);
    unsentDrink.current = null;
  }

  async function saveDrink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!current) return;
    const amount = Number(drinkAmount ?? current.servingMl);
    if (editingDrink) {
      if (await update({ action: "waterEdit", id: editingDrink, amountMl: amount }, "Drink updated.")) clearDrinkForm();
    } else {
      if (unsentDrink.current?.amount !== amount) unsentDrink.current = { id: manualId(), amount };
      if (await update({ action: "waterLog", id: unsentDrink.current.id, amountMl: amount }, "Drink logged.")) clearDrinkForm();
    }
  }

  function editDrink(drink: WaterDrink) {
    setEditingDrink(drink.id);
    setDrinkAmount(String(drink.amountMl));
    requestAnimationFrame(() => drinkField.current?.focus());
  }

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-5 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-gray-900">Water</h1>
      {available === false && <p className="text-sm text-gray-600">The water log is available in the My Tracker Android app.</p>}
      {available && !accountId && <p role="alert" className="text-sm text-red-700">Sign in again to open the water log.</p>}
      {error && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-red-700">{error}</p>
          {!current && <Button type="button" variant="outline" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>}
        </div>
      )}
      {state && (
        <label className="flex items-center justify-between gap-2 text-sm font-medium text-gray-700">
          Log date
          <Input type="date" value={date ?? state.today} max={state.today} aria-label="Log date"
            className="h-11 w-40 min-w-0 bg-white" disabled={busy} onChange={(event) => {
              const value = event.currentTarget.value;
              if (!value) return;
              setDate(value === state.today ? null : value);
              setSavedMessage("");
              clearDrinkForm();
            }} />
        </label>
      )}
      {available && accountId && !current && !error && <p role="status" className="text-sm text-gray-600">Loading water log…</p>}
      {current && (
        <>
          <section aria-labelledby="water-summary" className="space-y-3 rounded-xl border border-tracker-sky bg-tracker-mist p-4">
            <h2 id="water-summary" className="flex items-center gap-2 text-sm font-semibold text-tracker-deep">
              <Droplet aria-hidden="true" className="size-4" /> {current.date === current.today ? "Today’s intake" : "Daily intake"}
            </h2>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-2xl font-bold tabular-nums text-gray-900">{amountLabel(current.totalMl)}</p>
              <p className="text-sm font-medium text-gray-700">{current.drinks.length} {current.drinks.length === 1 ? "drink" : "drinks"}</p>
            </div>
            {current.goalMl !== null && (
              <>
                <p className="text-sm tabular-nums text-gray-700">
                  Goal {amountLabel(current.goalMl)} · {current.totalMl >= current.goalMl
                    ? "Daily goal reached" : `${amountLabel(current.goalMl - current.totalMl)} to go`}
                </p>
                <progress aria-label="Daily water goal" max={current.goalMl} value={Math.min(current.totalMl, current.goalMl)}
                  className="block h-2 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-white [&::-webkit-progress-value]:bg-tracker-deep" />
              </>
            )}
            {settings === null && (
              <Button type="button" variant="outline" className="min-h-11" disabled={busy}
                onClick={() => setSettings({ serving: String(current.servingMl), goal: String(current.goalMl ?? "") })}>
                {current.goalMl === null ? "Set daily goal" : "Edit goal"} & serving
              </Button>
            )}
          </section>
          {settings && (
            <form aria-label="Water goal and serving" className="space-y-3 rounded-xl border border-gray-200 bg-white p-3"
              onSubmit={async (event) => {
                event.preventDefault();
                if (await update({ action: "waterSettings", servingMl: Number(settings.serving),
                  goalMl: settings.goal === "" ? null : Number(settings.goal) }, "Water settings saved.")) {
                  setSettings(null);
                }
              }}>
              <fieldset disabled={busy} className="grid grid-cols-2 gap-3">
                <label className="min-w-0 text-sm font-medium text-gray-700">
                  Daily goal (mL)
                  <Input {...volumeInput} className="mt-1 h-11" value={settings.goal}
                    onChange={(event) => setSettings({ ...settings, goal: event.currentTarget.value })} />
                </label>
                <label className="min-w-0 text-sm font-medium text-gray-700">
                  Reminder serving (mL)
                  <Input {...volumeInput} required className="mt-1 h-11" value={settings.serving}
                    onChange={(event) => setSettings({ ...settings, serving: event.currentTarget.value })} />
                </label>
              </fieldset>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={busy} className="min-h-11 bg-tracker-deep hover:bg-tracker-deep/90">Save settings</Button>
                <Button type="button" variant="ghost" disabled={busy} onClick={() => setSettings(null)}>Cancel</Button>
              </div>
            </form>
          )}
          <p className="text-sm text-gray-600">Tap Done on a water reminder to log its serving. New reminders use {amountLabel(current.servingMl)}.</p>
          {(current.date === current.today || editingDrink !== null) && (
            <form aria-label={editingDrink ? "Edit drink" : "Log drink"} onSubmit={saveDrink} className="flex flex-wrap items-end gap-2">
              <label className="min-w-28 flex-1 text-sm font-medium text-gray-700">
                Amount (mL)
                <Input ref={drinkField} {...volumeInput} required className="mt-1 h-11 bg-white"
                  value={drinkAmount ?? current.servingMl} disabled={busy}
                  onChange={(event) => { setDrinkAmount(event.currentTarget.value); unsentDrink.current = null; }} />
              </label>
              <Button type="submit" disabled={busy} className="min-h-11 gap-1.5 bg-tracker-deep hover:bg-tracker-deep/90">
                {editingDrink ? "Save amount" : <><Plus aria-hidden="true" /> Log drink</>}
              </Button>
              {editingDrink && <Button type="button" variant="ghost" disabled={busy} onClick={clearDrinkForm}>Cancel</Button>}
            </form>
          )}
          {savedMessage && <p role="status" className="text-sm font-medium text-tracker-deep">{savedMessage}</p>}
          <section aria-labelledby="water-drinks" className="rounded-xl border border-gray-200 bg-white">
            <h2 id="water-drinks" className="border-b border-gray-100 px-3 py-2 font-semibold text-gray-900">Drinks</h2>
            {current.drinks.length ? (
              <ul className="divide-y divide-gray-100">
                {current.drinks.map((drink) => {
                  const time = clock.format(drink.timeMs);
                  return (
                    <li key={drink.id} className="flex items-center gap-1 px-3 py-1">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-gray-900">{amountLabel(drink.amountMl)}</p>
                        <time dateTime={new Date(drink.timeMs).toISOString()} className="block text-xs text-gray-600">{time}</time>
                      </div>
                      <Button type="button" variant="ghost" size="icon" className="size-11" disabled={busy}
                        aria-label={`Edit ${amountLabel(drink.amountMl)} drink at ${time}`} onClick={() => editDrink(drink)}>
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" className="size-11 text-red-700" disabled={busy}
                        aria-label={`Delete ${amountLabel(drink.amountMl)} drink at ${time}`} onClick={async () => {
                          if (await update({ action: "waterDelete", id: drink.id }, "Drink removed.") && editingDrink === drink.id) clearDrinkForm();
                        }}>
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="px-3 py-3 text-sm text-gray-600">No drinks logged for this day.</p>}
          </section>
        </>
      )}
    </div>
  );
}
