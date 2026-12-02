import { addDays, dateKey, isDateKey, parseDate } from "./dates.ts";
export function repeatDates(start: string, weekdays: unknown, weeks: unknown, interval: unknown = 1) {
  if (
    !isDateKey(start) ||
    !Array.isArray(weekdays) ||
    !weekdays.length ||
    weekdays.some((d) => !Number.isInteger(d) || d < 0 || d > 6) ||
    !Number.isInteger(weeks) ||
    Number(weeks) < 1 ||
    Number(weeks) > 52 ||
    !Number.isInteger(interval) ||
    Number(interval) < 1 ||
    Number(interval) > 52
  )
    throw new Error(
      "Bitte Wochentage sowie Zeitraum und Abstand bis 52 Wochen wählen.",
    );
  const dates: string[] = [];
  const first = parseDate(start);
  const firstWeekday = (first.getDay() + 6) % 7;
  for (let i = 1; i <= Number(weeks) * 7; i++) {
    if (Math.floor((i + firstWeekday) / 7) % Number(interval) !== 0) continue;
    const d = addDays(first, i);
    if (weekdays.includes((d.getDay() + 6) % 7)) dates.push(dateKey(d));
  }
  return dates;
}
