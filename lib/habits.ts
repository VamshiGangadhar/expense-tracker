export const gymOptions = [
  { value: "no", label: "No" },
  { value: "morning", label: "Morning" },
  { value: "evening", label: "Evening" },
  { value: "both", label: "Both" },
] as const;

export const booleanHabits = [
  { key: "breakfast", label: "Had breakfast" },
  { key: "sweets", label: "Ate sweets" },
  { key: "junkFood", label: "Ate junk food" },
  { key: "overspent", label: "Overspent" },
  { key: "reading", label: "Read a book" },
  { key: "skillDevelopment", label: "Practiced a skill" },
] as const;

type GymSession = (typeof gymOptions)[number]["value"];
export type HabitAnswers = Record<(typeof booleanHabits)[number]["key"], boolean | null> & {
  gym: GymSession | null;
  note: string;
};
export type HabitEntry = HabitAnswers & { date: string };
export type HabitEntries = Partial<Record<string, HabitEntry | null>>;

export const firstHabitDate = "1000-01-01";

const habitGoals = [
  { key: "gym", label: "Went to the gym", missed: "no" },
  { key: "breakfast", label: "Had breakfast", missed: false },
  { key: "sweets", label: "No sweets", missed: true },
  { key: "junkFood", label: "No junk food", missed: true },
  { key: "overspent", label: "Stayed within budget", missed: true },
  { key: "reading", label: "Read a book", missed: false },
  { key: "skillDevelopment", label: "Practiced a skill", missed: false },
] as const;

export function calendarDay(date: string) {
  return new Date(`${date}T00:00:00Z`);
}

export function dayOffset(date: string, days: number) {
  const day = calendarDay(date);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

export function getHabitStreak(entries: HabitEntries, today: string, habit: "sweets" | "reading", goal: boolean) {
  const successfulDates = Object.keys(entries)
    .filter((date) => date <= today && entries[date]?.[habit] === goal)
    .sort();

  const todayAnswered = typeof entries[today]?.[habit] === "boolean";
  const currentEnd = todayAnswered ? today : dayOffset(today, -1);
  let run = 0;
  let longest = 0;
  let lastSuccess: string | undefined;

  for (const date of successfulDates) {
    run = lastSuccess && dayOffset(lastSuccess, 1) === date ? run + 1 : 1;
    longest = Math.max(longest, run);
    lastSuccess = date;
  }

  return { current: lastSuccess === currentEnd ? run : 0, longest };
}

export function getHabitBreakdown(entries: HabitEntries, today: string, days: number) {
  const firstDay = dayOffset(today, 1 - days);
  const checkIns = Object.values(entries).filter(
    (entry): entry is HabitEntry => Boolean(entry && entry.date >= firstDay && entry.date <= today)
  );

  const habits = habitGoals.map(({ key, label, missed }) => {
    let answered = 0;
    let met = 0;

    for (const entry of checkIns) {
      const answer = entry[key];
      if (answer == null) continue;
      answered++;
      if (answer !== missed) met++;
    }

    return { key, label, answered, met };
  });

  return { daysLogged: checkIns.length, habits };
}
