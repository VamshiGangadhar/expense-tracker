"use client";

import { FormEvent, Fragment, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { ArrowDown, Check, CircleDot, Minus, Plus } from "lucide-react";
import HabitAnalysis, { HabitStreaks } from "@/components/habit-analysis";
import { Button } from "@/components/ui/button";
import API_CONFIG from "@/lib/api-config";
import { calendarDay, dayOffset, firstHabitDate, getBooleanHabits, gymOptions, type HabitAnswers, type HabitEntries, type HabitEntry } from "@/lib/habits";
import { cn } from "@/lib/utils";

const yesNoOptions = [
  { value: true, label: "Yes" },
  { value: false, label: "No" },
] as const;

const emptyAnswers: HabitAnswers = {
  gym: null,
  breakfast: null,
  sweets: null,
  junkFood: null,
  overspent: null,
  reading: null,
  skillDevelopment: null,
  studyPortionCompleted: null,
  mcqsDone: null,
  studyProgress: null,
  note: "",
};
const habitsUrl = `${API_CONFIG.BASE_URL}/api/habits`;
const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" });
const readableDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const historyDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function getToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function countAnswers(answers: HabitAnswers, studyMode: boolean) {
  return Number(answers.gym != null) + getBooleanHabits(studyMode).filter(({ key }) => answers[key] != null).length;
}

function habitRequestConfig() {
  const token = localStorage.getItem("expense_tracker_token");
  return { headers: { Authorization: `Bearer ${token}` }, timeout: 15000 };
}

function loadHabitEntries(from: string, to: string, signal: AbortSignal) {
  return axios.get<HabitEntry[]>(habitsUrl, { ...habitRequestConfig(), params: { from, to }, signal });
}

function HabitChoices<T extends string | boolean>({
  name, label, value, options, onChange,
}: {
  name: string;
  label: string;
  value: T | null;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-3 py-1 sm:px-5">
      <span id={`habit-label-${name}`} className="text-sm font-medium text-gray-900 sm:text-base">{label}</span>
      <div
        role="radiogroup"
        aria-labelledby={`habit-label-${name}`}
        className="flex items-stretch divide-x divide-gray-200 rounded-lg border border-gray-200 bg-gray-50"
      >
        {options.map((option) => (
          <label key={String(option.value)} className="group relative cursor-pointer">
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span className="flex min-h-11 min-w-12 items-center justify-center px-2 text-sm font-medium text-gray-700 transition-colors group-first:rounded-l-[7px] group-last:rounded-r-[7px] hover:bg-tracker-mist peer-checked:bg-tracker-deep peer-checked:text-white peer-focus-visible:relative peer-focus-visible:z-10 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-tracker-deep sm:min-w-14 sm:px-3">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

function DailyCheckIn({
  answers, studyMode, isSaved, hasChanges, isSaving, saveError, onChange, onSave,
}: {
  answers: HabitAnswers;
  studyMode: boolean;
  isSaved: boolean;
  hasChanges: boolean;
  isSaving: boolean;
  saveError: string | null;
  onChange: (answers: HabitAnswers) => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [showNote, setShowNote] = useState(Boolean(answers.note));
  const habits = getBooleanHabits(studyMode);
  const habitCount = habits.length + 1;
  const answered = countAnswers(answers, studyMode);
  const isUpToDate = isSaved && !hasChanges;
  const studyProgress = answers.studyProgress ?? 0;

  return (
    <form onSubmit={onSave} aria-labelledby="daily-check-in">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 pb-2 pt-3 sm:px-5 sm:pt-4">
        <h2 id="daily-check-in" className="text-base font-semibold text-gray-900">Daily check-in</h2>
        <span className="text-sm tabular-nums text-gray-600">{answered} of {habitCount} answered</span>
      </div>
      <div aria-hidden="true" className="mx-3 h-1 overflow-hidden rounded-full bg-tracker-mist sm:mx-5">
        <div
          className="h-full rounded-full bg-tracker-blue motion-safe:transition-[width]"
          style={{ width: `${(answered / habitCount) * 100}%` }}
        />
      </div>
      <fieldset disabled={isSaving} className="min-w-0 divide-y divide-gray-100 pb-1 pt-2 disabled:opacity-75">
        <HabitChoices name="gym" label="Gym" value={answers.gym} options={gymOptions}
          onChange={(gym) => onChange({ ...answers, gym })} />
        {habits.map(({ key, label }) => (
          <Fragment key={key}>
            <HabitChoices name={key} label={label} value={answers[key] ?? null} options={yesNoOptions}
              onChange={(value) => onChange(key === "studyPortionCompleted" ? {
                ...answers,
                studyPortionCompleted: value,
                studyProgress: value ? 100 : studyProgress === 100 ? 0 : studyProgress,
              } : { ...answers, [key]: value })} />
            {key === "studyPortionCompleted" && (
              <div className="px-3 py-2 sm:px-5">
                <div className="flex justify-between gap-2 text-sm">
                  <label htmlFor="habit-study-progress" className="font-medium text-gray-900">Study progress</label>
                  <output htmlFor="habit-study-progress" className="tabular-nums text-gray-600">{studyProgress}%</output>
                </div>
                <input
                  id="habit-study-progress"
                  type="range"
                  min={0}
                  max={100}
                  value={studyProgress}
                  aria-valuetext={`${studyProgress}%`}
                  onChange={(event) => {
                    const progress = event.currentTarget.valueAsNumber;
                    onChange({ ...answers, studyProgress: progress, studyPortionCompleted: progress === 100 });
                  }}
                  className="block h-11 w-full accent-tracker-deep"
                />
              </div>
            )}
          </Fragment>
        ))}
      </fieldset>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-t border-gray-200 bg-gray-50 px-3 py-2 sm:px-5">
        <button
          type="button"
          aria-expanded={showNote}
          disabled={isSaving}
          onClick={() => setShowNote(!showNote)}
          className="col-start-1 row-start-3 inline-flex min-h-11 items-center gap-2 justify-self-start rounded text-sm font-medium text-tracker-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-tracker-deep disabled:opacity-50"
        >
          {showNote ? <Minus aria-hidden="true" className="size-4" /> : <Plus aria-hidden="true" className="size-4" />}
          {showNote ? "Hide note" : answers.note ? "Show note" : "Add a note"}
        </button>
        {showNote && (
          <textarea
            aria-label="Note"
            maxLength={300}
            rows={2}
            placeholder="Anything worth remembering?"
            value={answers.note}
            disabled={isSaving}
            onChange={(event) => onChange({ ...answers, note: event.target.value })}
            className="col-span-2 row-start-1 my-1 w-full resize-y rounded-lg border border-gray-300 bg-white px-3 py-2 text-base text-gray-900 focus:border-tracker-deep focus:outline-none focus:ring-2 focus:ring-tracker-sky"
          />
        )}
        {saveError && <p role="alert" className="col-span-2 row-start-2 py-1.5 text-sm text-red-700">{saveError}</p>}
        <span role="status" className="sr-only">{isUpToDate ? "Check-in saved." : ""}</span>
        <Button
          type="submit"
          disabled={!hasChanges || answered === 0 || isSaving}
          className={cn(
            "col-start-2 row-start-3 min-h-11 gap-1.5 bg-tracker-deep text-white hover:bg-tracker-deep/90 focus-visible:ring-tracker-sky disabled:opacity-50",
            isUpToDate && "bg-tracker-mist text-tracker-deep disabled:opacity-100"
          )}
        >
          {isUpToDate && <Check aria-hidden="true" className="size-4" />}
          {isSaving ? "Saving…" : isUpToDate ? "Saved" : isSaved ? "Save changes" : "Save check-in"}
        </Button>
      </div>
    </form>
  );
}

export default function DailyHabits({ studyMode }: { studyMode: boolean }) {
  const [today, setToday] = useState(getToday);
  const [selectedDate, setSelectedDate] = useState(today);
  const [entries, setEntries] = useState<HabitEntries>({});
  const [drafts, setDrafts] = useState<Record<string, HabitAnswers>>({});
  const [loadErrorRange, setLoadErrorRange] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [historyLoad, setHistoryLoad] = useState<{ through: string; status: "ready" | "error" } | null>(null);
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const checkInSection = useRef<HTMLElement>(null);
  const habits = getBooleanHabits(studyMode);
  const habitCount = habits.length + 1;

  const savedCheckIns = useMemo(() => Object.values(entries)
    .filter((item): item is HabitEntry => Boolean(item && item.date <= today))
    .sort((left, right) => right.date.localeCompare(left.date)), [entries, today]);

  const recentDates = Array.from({ length: 7 }, (_, index) => dayOffset(today, index - 6));
  const historyStatus = historyLoad?.through === today ? historyLoad.status : "loading";
  const needsRecentDays = entries[today] === undefined;
  const from = needsRecentDays ? recentDates[0] : selectedDate;
  const to = needsRecentDays ? today : selectedDate;
  const entry = historyStatus === "ready" ? entries[selectedDate] ?? null : entries[selectedDate];
  const draft = drafts[selectedDate];
  const shouldLoad = needsRecentDays || entry === undefined;
  const range = `${from}/${to}`;
  const analysisStatus = needsRecentDays && loadErrorRange === range ? "error" : historyStatus;
  const showingTodayWithoutDraft = selectedDate === today && !draft;

  useEffect(() => {
    function refreshToday() {
      const currentDay = getToday();
      if (currentDay === today || isSaving) return;

      setToday(currentDay);
      if (showingTodayWithoutDraft) setSelectedDate(currentDay);
    }

    const interval = window.setInterval(refreshToday, 60000);
    window.addEventListener("focus", refreshToday);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshToday);
    };
  }, [today, isSaving, showingTodayWithoutDraft]);

  useEffect(() => {
    if (!shouldLoad) return;

    const controller = new AbortController();
    loadHabitEntries(from, to, controller.signal)
      .then(({ data }) => {
        const loadedDays: HabitEntries = {};
        for (let day = from; day <= to; day = dayOffset(day, 1)) loadedDays[day] = null;
        for (const item of data) loadedDays[item.date] = item;
        setEntries((current) => ({ ...loadedDays, ...current }));
        setLoadErrorRange("");
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadErrorRange(range);
      });

    return () => controller.abort();
  }, [attempt, from, range, shouldLoad, to]);

  useEffect(() => {
    if (needsRecentDays) return;

    const controller = new AbortController();
    loadHabitEntries(firstHabitDate, today, controller.signal)
      .then(({ data }) => {
        const history = Object.fromEntries(data.map((item) => [item.date, item]));
        setEntries((current) => ({ ...history, ...current }));
        setHistoryLoad({ through: today, status: "ready" });
      })
      .catch(() => {
        if (!controller.signal.aborted) setHistoryLoad({ through: today, status: "error" });
      });

    return () => controller.abort();
  }, [historyAttempt, needsRecentDays, today]);

  function retryCheckIn() {
    setLoadErrorRange("");
    setAttempt((previous) => previous + 1);
  }

  function retryAnalysis() {
    if (needsRecentDays) {
      retryCheckIn();
      return;
    }
    setHistoryLoad(null);
    setHistoryAttempt((previous) => previous + 1);
  }

  function selectDate(date: string) {
    if (isSaving || date < firstHabitDate || date > today) return;
    setSelectedDate(date);
    setSaveError(null);
  }

  async function saveCheckIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || isSaving) return;

    setIsSaving(true);
    setSaveError(null);
    try {
      const payload = {
        ...Object.fromEntries(habits.map(({ key }) => [key, draft[key]])),
        gym: draft.gym,
        note: draft.note,
        ...(studyMode && { studyProgress: draft.studyProgress }),
      };
      const { data } = await axios.put<HabitEntry>(`${habitsUrl}/${selectedDate}`, payload, habitRequestConfig());
      setEntries((current) => ({ ...current, [data.date]: data }));
      setDrafts((current) => {
        const remaining = { ...current };
        delete remaining[data.date];
        return remaining;
      });
    } catch (error) {
      const message = axios.isAxiosError<{ error?: string }>(error) && error.response?.data?.error;
      setSaveError(message || "Could not save your check-in. Try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-3 pb-8 pt-3 sm:px-6 sm:pt-5">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 sm:mb-4">
        <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">Daily habits</h1>
        <div className="flex items-end gap-2">
          {selectedDate !== today && (
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving}
              onClick={() => selectDate(today)}
              className="min-h-11 px-2 text-tracker-deep hover:bg-tracker-mist hover:text-tracker-deep"
            >
              Today
            </Button>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor="habit-check-in-date" className="text-sm font-medium text-gray-700">Check-in date</label>
            <input
              id="habit-check-in-date"
              type="date"
              min={firstHabitDate}
              max={today}
              value={selectedDate}
              disabled={isSaving}
              onChange={(event) => selectDate(event.currentTarget.value)}
              className="min-h-11 rounded-lg border border-gray-300 bg-white px-2 text-base text-gray-900 focus:border-tracker-deep focus:outline-none focus:ring-2 focus:ring-tracker-sky"
            />
          </div>
        </div>
      </header>

      <HabitStreaks entries={entries} today={today} studyMode={studyMode} status={analysisStatus} onRetry={retryAnalysis} />

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,2fr)_minmax(13rem,1fr)]">
        <section ref={checkInSection} tabIndex={-1} aria-label="Check-in" aria-busy={entry === undefined && loadErrorRange !== range}
          className="scroll-mt-3 overflow-hidden rounded-xl border border-gray-200 bg-white">
          {entry === undefined ? (
            loadErrorRange === range ? (
              <div className="flex flex-wrap items-center gap-3 p-4">
                <p role="alert" className="text-sm text-red-700">Could not load your check-in.</p>
                <Button variant="outline" onClick={retryCheckIn}>Retry</Button>
              </div>
            ) : (
              <p role="status" className="p-4 text-sm text-gray-600">Loading check-in…</p>
            )
          ) : (
            <DailyCheckIn
              key={selectedDate}
              answers={{ ...emptyAnswers, ...(draft ?? entry) }}
              studyMode={studyMode}
              isSaved={Boolean(entry)}
              hasChanges={Boolean(draft)}
              isSaving={isSaving}
              saveError={saveError}
              onChange={(answers) => setDrafts((current) => ({ ...current, [selectedDate]: answers }))}
              onSave={saveCheckIn}
            />
          )}
        </section>

        <section aria-labelledby="recent-habits" aria-busy={needsRecentDays && loadErrorRange !== range}
          className="rounded-xl border border-gray-200 bg-white p-3 sm:p-4">
          <div className="-mt-2 flex items-center justify-between gap-2">
            <h2 id="recent-habits" className="text-sm font-semibold text-gray-900 sm:text-base">Last 7 days</h2>
            <a
              href="#habit-analysis"
              className="inline-flex min-h-11 items-center gap-1 rounded px-1 text-sm font-medium text-tracker-deep hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-tracker-deep"
            >
              Analysis <ArrowDown aria-hidden="true" className="size-3.5" />
            </a>
          </div>
          <div className="grid grid-cols-7 gap-0.5 md:grid-cols-1 md:gap-1">
            {recentDates.map((day) => {
              const date = calendarDay(day);
              const saved = entries[day];
              const answered = saved ? countAnswers(saved, studyMode) : 0;
              const dayLabel = day === today ? "Today" : weekday.format(date);
              const summary = saved ? `${answered} of ${habitCount} saved` : "No check-in";
              const Status = answered === habitCount ? Check : answered ? CircleDot : Minus;
              return (
                <button
                  key={day}
                  type="button"
                  disabled={isSaving || needsRecentDays}
                  aria-current={day === selectedDate ? "date" : undefined}
                  aria-label={`${dayLabel}, ${readableDate.format(date)}, ${summary}`}
                  onClick={() => selectDate(day)}
                  className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-xs text-gray-600 hover:bg-tracker-mist focus-visible:outline focus-visible:outline-2 focus-visible:outline-tracker-deep aria-[current=date]:bg-tracker-mist aria-[current=date]:font-semibold aria-[current=date]:text-tracker-deep md:flex-row md:justify-start md:gap-2 md:px-2"
                >
                  <span className="md:w-10">{dayLabel}</span>
                  <span aria-hidden="true" className="md:hidden">{date.getUTCDate()}</span>
                  <span aria-hidden="true" className="hidden md:block">{readableDate.format(date)}</span>
                  <Status aria-hidden="true" className={cn("size-3.5 md:ml-auto", answered ? "text-tracker-deep" : "text-gray-400")} />
                </button>
              );
            })}
          </div>
        </section>
      </div>

      <section aria-labelledby="check-in-history" aria-busy={analysisStatus === "loading"}
        className="mt-4 rounded-xl border border-gray-200 bg-white p-3 sm:p-4">
        <h2 id="check-in-history" className="text-base font-semibold text-gray-900">Check-in history</h2>
        {analysisStatus === "loading" && <p role="status" className="mt-2 text-sm text-gray-600">Loading check-ins…</p>}
        {analysisStatus === "error" && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-red-700">Could not load all check-ins.</p>
            <Button type="button" variant="outline" className="min-h-11" onClick={retryAnalysis}>Retry history</Button>
          </div>
        )}
        {analysisStatus === "ready" && savedCheckIns.length === 0 && (
          <p className="mt-2 text-sm text-gray-600">No saved check-ins yet.</p>
        )}
        {savedCheckIns.length > 0 && (
          <ul className="mt-2 max-h-64 divide-y divide-gray-100 overflow-y-auto">
            {savedCheckIns.map((item) => (
              <li key={item.date}>
                <button
                  type="button"
                  disabled={isSaving}
                  aria-current={item.date === selectedDate ? "date" : undefined}
                  onClick={() => {
                    selectDate(item.date);
                    checkInSection.current?.focus();
                  }}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 text-sm text-gray-700 hover:bg-tracker-mist focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-tracker-deep aria-[current=date]:bg-tracker-mist aria-[current=date]:text-tracker-deep disabled:opacity-50"
                >
                  <time dateTime={item.date} className="font-medium">{historyDate.format(calendarDay(item.date))}</time>
                  <span className="shrink-0 text-xs tabular-nums text-gray-600">{countAnswers(item, studyMode)} of {habitCount} saved</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <HabitAnalysis entries={entries} today={today} studyMode={studyMode} status={analysisStatus} onRetry={retryAnalysis} />
    </div>
  );
}
