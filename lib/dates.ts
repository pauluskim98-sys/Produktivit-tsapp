export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function parseDate(key: string): Date {
  return new Date(`${key}T12:00:00`);
}
export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}
export function monday(date: Date): Date {
  return addDays(date, -((date.getDay() + 6) % 7));
}
export function weekNumber(date: Date): number {
  const d = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  return Math.ceil(
    ((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7,
  );
}
export function isDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const d = parseDate(value);
  return !Number.isNaN(d.getTime()) && dateKey(d) === value;
}

function calendarDayDistance(day: string, today: string) {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
}

export function relativeCalendarDay(day: string, today: string): string {
  return formatRelativeCalendarDays(calendarDayDistance(day, today));
}

export function futureAppointmentDistance(day: string | null, today = dateKey(new Date())): string {
  const days = day ? calendarDayDistance(day, today) : NaN;
  return days > 14 ? formatRelativeCalendarDays(days) : "";
}

export function calendarEventStartDay(event: { start: string; allDay: boolean }): string {
  return event.allDay ? event.start.slice(0, 10) : dateKey(new Date(event.start));
}

function formatRelativeCalendarDays(days: number): string {
  if (!Number.isFinite(days)) return "";
  if (days === 0) return "Heute";
  if (days === 1) return "Morgen";
  if (days === -1) return "Gestern";
  const weeks = Math.floor(Math.abs(days) / 7);
  const rest = Math.abs(days) % 7;
  const parts: string[] = [];
  if (weeks) parts.push(weeks === 1 ? "1 Woche" : `${weeks} Wochen`);
  if (rest) parts.push(rest === 1 ? "1 Tag" : `${rest} Tagen`);
  return `${days > 0 ? "in" : "vor"} ${parts.join(" und ")}`;
}

const journalWeekday = new Intl.DateTimeFormat("de-DE", { weekday: "long" });
const journalMonth = new Intl.DateTimeFormat("de-DE", { month: "long" });

export function journalDayHeading(day: string, today: string) {
  const date = parseDate(day);
  const weekStart = (value: Date) => Date.parse(dateKey(monday(value)) + "T00:00:00Z");
  const weeks = (weekStart(date) - weekStart(parseDate(today))) / 604_800_000;
  const weekday = journalWeekday.format(date);

  if (Math.abs(weeks) >= 8) {
    const weekOfMonth = Math.ceil(date.getDate() / 7);
    return { weekday, context: `${weekOfMonth}. Woche ${journalMonth.format(date)}`, relative: false };
  }
  const context = weeks === -1 ? "letzte Woche"
    : weeks < -1 ? `vor ${-weeks} Wochen`
    : weeks === 1 ? "nächste Woche"
    : weeks === 2 ? "übernächste Woche"
    : weeks > 2 ? `in ${weeks} Wochen`
    : "";
  return { weekday, context, relative: true };
}
