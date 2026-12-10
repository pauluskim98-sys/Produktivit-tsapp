import type { Todo } from "./types";
import { dateKey, parseDate, addDays, monday, isDateKey } from "./dates.ts";
import { toMinutes, toTime } from "./schedule.ts";
export type BrowsePeriod = "week" | "month" | "year";
export type CalendarPointer = { x: number; y: number };
export function withinCalendarDragLane(x:number,left:number,right:number) {
  const resistance=Math.min(10,(right-left)*.1);
  return x>=left-resistance && x<=right+resistance;
}

export function placeCalendarEditor(pointer: CalendarPointer, panel: {width:number;height:number}, viewport: {width:number;height:number}) {
  const gap = 12;
  const side = pointer.x + gap + panel.width <= viewport.width - gap
    ? pointer.x + gap
    : pointer.x - gap - panel.width;
  return {
    x: Math.max(gap, Math.min(side, viewport.width - panel.width - gap)),
    y: Math.max(gap, Math.min(pointer.y - gap, viewport.height - panel.height - gap)),
  };
}

export function stepCalendarPeriod(anchor: string, period: BrowsePeriod, direction: number): string {
  const date = parseDate(anchor);
  if (period === "year") return dateKey(new Date(date.getFullYear() + direction, 0, 1));
  if (period === "month") return dateKey(new Date(date.getFullYear(), date.getMonth() + direction, 1));
  return dateKey(addDays(monday(date), direction * 7));
}

export function periodRange(key: unknown) {
  if (typeof key !== "string") return null;
  const parts = key.split(":");
  const kind = parts.length === 1 ? "day" : parts[0];
  const date = parts.at(-1)!;
  if (!["day", "week", "month", "year"].includes(kind) || !isDateKey(date))
    return null;
  const d = parseDate(date);
  const start =
    kind === "week"
      ? monday(d)
      : kind === "month"
        ? new Date(d.getFullYear(), d.getMonth(), 1)
        : kind === "year"
          ? new Date(d.getFullYear(), 0, 1)
          : d;
  const end =
    kind === "week"
      ? addDays(start, 6)
      : kind === "month"
        ? new Date(d.getFullYear(), d.getMonth() + 1, 0)
        : kind === "year"
          ? new Date(d.getFullYear(), 11, 31)
          : d;
  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(dateKey(d));
  return { kind, start: dateKey(start), end: dateKey(end), days };
}
export function nextTask(todos: Todo[], id: string, key: string) {
  const t = todos.find((t) => t.id === id);
  if (!t?.plannedDate || !t.time) return null;
  const day = t.plannedDate,
    time = toMinutes(t.time);
  const candidates = todos
    .filter((x) => x.id !== id && x.plannedDate && x.time)
    .map((x) => ({
      todo: x,
      day: Math.round(
        (Date.parse(x.plannedDate!) - Date.parse(day)) / 86400000,
      ),
      minute: toMinutes(x.time) - time,
    }));
  const horizontal = key === "ArrowLeft" || key === "ArrowRight";
  const sign = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
  const eligible = candidates.filter((x) =>
    horizontal ? x.day * sign > 0 : x.day === 0 && x.minute * sign > 0,
  );
  eligible.sort((a, b) =>
    horizontal
      ? Math.abs(a.day) - Math.abs(b.day) ||
        Math.abs(a.minute) - Math.abs(b.minute)
      : Math.abs(a.minute) - Math.abs(b.minute),
  );
  return eligible[0]?.todo.id || null;
}
export function shiftTasks(
  todos: Todo[],
  source: Todo,
  day: string,
  time: string,
  copy = false,
) {
  const dayDelta = Math.round(
    (Date.parse(day) - Date.parse(source.plannedDate!)) / 86400000,
  );
  const minuteDelta = toMinutes(time) - toMinutes(source.time);
  return todos.map((t) => {
    const minutes = toMinutes(t.time) + minuteDelta;
    return {
      ...structuredClone(t),
      plannedDate: dateKey(
        addDays(
          parseDate(t.plannedDate!),
          dayDelta + Math.floor(minutes / 1440),
        ),
      ),
      time: toTime(((minutes % 1440) + 1440) % 1440),
      ...(copy
        ? {
            id: crypto.randomUUID(),
            done: false,
            createdAt: new Date().toISOString(),
            subtasks: t.subtasks.map((s) => ({
              ...s,
              id: crypto.randomUUID(),
              done: false,
            })),
          }
        : {}),
    };
  });
}

export function moveTaskGroup(
  todos: Todo[],
  source: Todo,
  day: string,
  time?: string,
) {
  const base = source.plannedDate || day;
  const delta = Math.round((Date.parse(day) - Date.parse(base)) / 86400000);
  return todos.map((t) => {
    if (source.plannedDate && source.time && t.plannedDate && t.time && time)
      return shiftTasks([t], source, day, time)[0];
    return {
      ...t,
      plannedDate: t.plannedDate
        ? dateKey(addDays(parseDate(t.plannedDate), delta))
        : day,
      time: time || t.time,
      duration: time ? t.duration || 60 : t.duration,
    };
  });
}
