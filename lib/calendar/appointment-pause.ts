
import type { Todo } from "../types";
import { addDays, dateKey, parseDate } from "../dates.ts";
import { dayDistance, toMinutes, toTime } from "../schedule.ts";

type AppointmentChange = { id: string; before: Todo; after: Todo | null };

export function pauseAppointment(todos: Todo[], days: string[], time: string, duration: number, targetId?: string): AppointmentChange[] {
  const changes = new Map<string, AppointmentChange>();
  for (const day of days) {
    const candidates = todos.flatMap(todo => {
      if (!todo.plannedDate || !todo.time || todo.tags.includes("stored") || changes.has(todo.id)) return [];
      if (targetId && days.length === 1 && todo.id !== targetId) return [];
      const start = toMinutes(todo.time) + 1440 * dayDistance(day, todo.plannedDate);
      const end = start + (todo.duration || 60);
      const from = toMinutes(time), to = from + duration;
      return start < to && end > from ? [{todo, start, end, from, to}] : [];
    });
    if (candidates.length !== 1) continue;
    const {todo, start, end, from, to} = candidates[0];
    const head = from > start, tail = to < end;
    if (!head && !tail) continue;
    const newStart = head ? start : to;
    const first = {
      ...todo,
      plannedDate: dateKey(addDays(parseDate(day), Math.floor(newStart / 1440))),
      time: toTime((newStart % 1440 + 1440) % 1440),
      duration: (head ? from : end) - newStart,
      travelAfter: head && tail ? 0 : todo.travelAfter,
    };
    changes.set(todo.id, {id:todo.id, before:first, after:todo});
    if (head && tail) {
      const id = crypto.randomUUID();
      const last = {
        ...todo, id, seriesId:"",
        plannedDate: dateKey(addDays(parseDate(day), Math.floor(to / 1440))),
        time: toTime(to % 1440), duration: end - to,
        travelBefore:0, reminder:false, reminderMinutes:0,
        tags:[...new Set([...todo.tags, "calendar:pause-part"])],
        subtasks:todo.subtasks.map(task => ({...task, id:crypto.randomUUID()})),
      };
      changes.set(id, {id, before:last, after:null});
    }
  }
  if (!changes.size) throw new Error("Ziehe die Pause innerhalb eines LifeMap-Termins auf, sodass ein Teil des Termins übrig bleibt.");
  return [...changes.values()];
}
