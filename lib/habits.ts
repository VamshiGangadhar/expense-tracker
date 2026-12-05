export const gymOptions = [
  { value: "no", label: "No" },
  { value: "morning", label: "Morning" },
  { value: "evening", label: "Evening" },
  { value: "both", label: "Both" },
] as const;

const commonHabits = [
  { key: "breakfast", label: "Had breakfast" },
  { key: "sweets", label: "Ate sweets" },
  { key: "junkFood", label: "Ate junk food" },
  { key: "overspent", label: "Overspent" },
] as const;

const regularHabits = [
  ...commonHabits,
  { key: "reading", label: "Read a book" },
  { key: "skillDevelopment", label: "Practiced a skill" },
] as const;

const studyHabits = [
  ...commonHabits,
  { key: "studyPortionCompleted", label: "Finished your study plan?" },
  { key: "mcqsDone", label: "Did MCQs?" },
] as const;

export function getBooleanHabits(studyMode: boolean) {
  return studyMode ? studyHabits : regularHabits;
}

type GymSession = (typeof gymOptions)[number]["value"];
type BooleanHabit = (typeof regularHabits | typeof studyHabits)[number]["key"];
export type HabitAnswers = Record<BooleanHabit, boolean | null> & {
  gym: GymSession | null;
  studyProgress: number | null;
  note: string;
};
export type HabitEntry = HabitAnswers & { date: string };
export type HabitEntries = Partial<Record<string, HabitEntry | null>>;

export const firstHabitDate = "1000-01-01";

type HabitKey = BooleanHabit | "gym";

const habitGoals = {
  gym: { label: "Went to the gym", missed: "no" },
  breakfast: { label: "Had breakfast", missed: false },
  sweets: { label: "No sweets", missed: true },
  junkFood: { label: "No junk food", missed: true },
  overspent: { label: "Stayed within budget", missed: true },
  reading: { label: "Read a book", missed: false },
  skillDevelopment: { label: "Practiced a skill", missed: false },
  studyPortionCompleted: { label: "Finished the study plan", missed: false },
  mcqsDone: { label: "Did MCQs", missed: false },
} satisfies { [Key in HabitKey]: { label: string; missed: NonNullable<HabitAnswers[Key]> } };

export function calendarDay(date: string) {
  return new Date(`${date}T00:00:00Z`);
}

export function dayOffset(date: string, days: number) {
  const day = calendarDay(date);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

export function getHabitStreak(entries: HabitEntries, today: string, habit: HabitKey) {
  const { missed } = habitGoals[habit];
  const successfulDates = Object.keys(entries)
    .filter((date) => {
      const answer = entries[date]?.[habit];
      return date <= today && answer != null && answer !== missed;
    })
    .sort();

  const todayAnswered = entries[today]?.[habit] != null;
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

export function getHabitBreakdown(entries: HabitEntries, today: string, days: number, studyMode: boolean) {
  const firstDay = dayOffset(today, 1 - days);
  const checkIns = Object.values(entries).filter(
    (entry): entry is HabitEntry => Boolean(entry && entry.date >= firstDay && entry.date <= today)
  );

  const habitKeys = ["gym", ...getBooleanHabits(studyMode).map(({ key }) => key)] as const;
  const habits = habitKeys.map((key) => {
    const { label, missed } = habitGoals[key];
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
