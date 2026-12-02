import ICAL from "ical.js";
import { isDateKey } from "../dates.ts";
import { taskDay } from "../planner-day.ts";
import type { Todo } from "../types";

export function exportLifeMapCalendar(todos: Todo[], now = new Date()): string {
  const calendar = new ICAL.Component("vcalendar");
  calendar.addPropertyWithValue("version", "2.0");
  calendar.addPropertyWithValue("prodid", "-//LifeMap//Kalender//DE");
  calendar.addPropertyWithValue("calscale", "GREGORIAN");
  calendar.addPropertyWithValue("x-wr-calname", "LifeMap");
  const stamp = ICAL.Time.fromJSDate(now, true);

  for (const todo of todos) {
    const day = taskDay(todo);
    if (!isDateKey(day) || todo.tags.includes("stored")) continue;
    const component = new ICAL.Component("vevent");
    const event = new ICAL.Event(component);
    event.uid = `${encodeURIComponent(todo.id)}@lifemap.local`;
    event.summary = todo.title;
    const timed = /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(todo.time);
    const start = timed ? ICAL.Time.fromDateTimeString(`${day}T${todo.time}:00`) : ICAL.Time.fromDateString(day);
    const end = start.clone();
    end.addDuration(timed ? ICAL.Duration.fromSeconds(Math.max(60, Math.round((todo.duration || 60) * 60))) : ICAL.Duration.fromString("P1D"));
    event.startDate = start;
    event.endDate = end;
    if (todo.location) event.location = todo.location;
    if (todo.description) event.description = todo.description;
    component.addPropertyWithValue("dtstamp", stamp);
    calendar.addSubcomponent(component);
  }
  return calendar.toString() + "\r\n";
}
