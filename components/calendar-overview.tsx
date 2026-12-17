"use client";
import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { useDroppable, useDraggable } from "@dnd-kit/core";
import type { CalendarEvent, Todo } from "@/lib/types";
import { eventsForDay } from "@/lib/day-assessment";
import { eventBlockTitle, eventPresentation, importedEventDisplayTitle } from "@/lib/subjects";
import { calendarEventStartDay, dateKey, futureAppointmentDistance, parseDate } from "@/lib/dates";
import { periodRange, type CalendarPointer } from "@/lib/calendar-interactions";
import PeriodTask from "./period-task";
import { eventFlag, taskFlag, taskPriority, TASK_COLOR_HEX } from "@/lib/task-colors";
import { calendarTitle } from "@/lib/calendar-title";
import { moodPresentation, type NotebookMood } from "@/lib/notebook-layout";
import { taskDay } from "@/lib/planner-day";
import { AttendanceCheck } from "./timeline";
const dow = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
type Props = {
  period: string;
  moods?:Record<string,NotebookMood>;
  todos: Todo[];
  events: CalendarEvent[];
  connections: { id: string; color: string }[];
  onPick: (day: string) => void;
  onNavigatePeriod?: (period: {
    view: "month" | "year" | null;
    anchor: string;
  }) => void;
  large?: boolean;
  onOpen?: (id: string) => void;
  onToggle?: (todo: Todo) => void;
  onImportance?: (todo:Todo,important:boolean)=>void;
  onExtend?: (todo: Todo, days: string[]) => Promise<void>;
  onCreate?: (day: string, pointer?: CalendarPointer) => void;
  onEventAttend?: (event:CalendarEvent)=>void;
};
export function CalendarOverview(props: Props) {
  const range = periodRange(props.period);
  if (!range) return null;
  const annual = range.kind === "year";
  const months = annual
    ? Array.from(
        { length: 12 },
        (_, i) => new Date(Number(range.start.slice(0, 4)), i, 1),
      )
    : [parseDate(range.start)];
  return (
    <div
      className={`calendar-overview ${props.large ? "calendar-overview-large" : ""} ${annual ? "annual-overview" : ""}`}
      tabIndex={props.large ? 0 : undefined}
    >
      {range.kind === "week" ? (
        <section className="mini-month">
          <div className="mini-weekdays">
            {range.days.map((d) => (
              <span key={d}>
                {parseDate(d).toLocaleDateString("de-DE", { weekday: "short" })}
              </span>
            ))}
          </div>
          <div className="mini-week-grid">
            {range.days.map((d) => (
              <DateCell key={d} day={d} {...props} compact={false} />
            ))}
          </div>
        </section>
      ) : (
        months.map((month) => (
          <section
            key={dateKey(month)}
            className={`mini-month ${annual ? "year-month" : ""}`}
          >
            <h3>
              <button
                className="overview-month-link"
                aria-label={`${month.toLocaleDateString("de-DE", { month: "long" })} öffnen`}
                onClick={() =>
                  props.onNavigatePeriod?.({
                    view: "month",
                    anchor: dateKey(month),
                  })
                }
              >
                {month.toLocaleDateString("de-DE", { month: "long" })}
              </button>
            </h3>
            <div className="mini-month-grid">
              {dow.map((d) => (
                <span className="overview-weekday" key={d}>
                  {d}
                </span>
              ))}
              {Array.from({ length: (month.getDay() + 6) % 7 }, (_, i) => (
                <span key={`blank${i}`} />
              ))}
              {Array.from(
                {
                  length: new Date(
                    month.getFullYear(),
                    month.getMonth() + 1,
                    0,
                  ).getDate(),
                },
                (_, i) => (
                  <DateCell
                    key={i}
                    day={dateKey(
                      new Date(month.getFullYear(), month.getMonth(), i + 1),
                    )}
                    {...props}
                    compact={annual}
                  />
                ),
              )}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
function DateCell({
  day,
  compact,
  ...props
}: Props & { day: string; compact: boolean }) {
  const mood=props.moods?.[day];
  const moodDetail=mood && moodPresentation(mood);
  const moodTitle=mood ? [moodDetail?.label,mood.reason].filter(Boolean).join(" · ") : undefined;
  const scope = useId();
  const { setNodeRef, isOver } = useDroppable({
    id: `period-day:${scope}:${day}`,
    data: { kind: "periodday", day },
  });
  const hasDayPreview=compact || !props.large;
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  const today = dateKey(new Date());
  const dayDistance = futureAppointmentDistance(day, today);
  const own = props.todos.filter((t) => taskDay(t) === day);
  const all = [
    ...own.map((t) => ({
      id: t.id,
      title: t.title,
      time: t.time,
      color: t.calendarGroupColor || TASK_COLOR_HEX[t.color || "green"],
      distance: dayDistance,
      detail: `${t.title}${t.time ? `\n${t.time} · ${t.duration || 60} Min.` : ""}${t.description ? `\n${t.description}` : ""}`,
      todo: t,
      imported:undefined,
      flag: taskFlag(taskPriority(t)),
      taskIds: [t.id],
    })),
    ...eventsForDay(props.events, day).map((e) => ({
      id: e.id,
      title: importedEventDisplayTitle(e.title),
      distance: futureAppointmentDistance(calendarEventStartDay(e), today),
      detail: `${importedEventDisplayTitle(e.title)}\n${e.allDay ? "Ganztägig" : `${new Date(e.start).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}–${new Date(e.end).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}`}${e.location ? `\n${e.location}` : ""}`,
      time: e.allDay
        ? ""
        : new Date(e.start).toLocaleTimeString("de-DE", {
            hour: "2-digit",
            minute: "2-digit",
          }),
      color: eventPresentation(
        e,
        props.connections.find((c) => c.id === e.connectionId)?.color,
      ).color,
      todo: undefined as Todo | undefined,
      imported:e,
      flag: eventFlag(e),
      taskIds: [] as string[],
    })),
  ].sort(
    (a, b) =>
      (a.time || "00:00").localeCompare(b.time || "00:00") ||
      a.title.localeCompare(b.title),
  );
  const monthEntries = Array.from(
    all.reduce((entries, entry) => {
      const key = entry.todo ? `task:${eventBlockTitle(entry.title).toLocaleLowerCase("de-DE")}` : `event:${entry.id}`;
      const existing = entries.get(key);
      if (existing) {
        existing.detail += `\n\n${entry.detail}`;
        existing.taskIds = [
          ...new Set([...existing.taskIds, ...entry.taskIds]),
        ];
        if (!existing.todo && entry.todo) {
          existing.todo = entry.todo;
          existing.id = entry.id;
          existing.color = entry.color;
        }
      } else {
        entries.set(key, { ...entry });
      }
      return entries;
    }, new Map<string, (typeof all)[number]>()),
    ([, entry]) => entry,
  );
  const showTip=(element:HTMLElement)=>{
    if(!hasDayPreview || !all.length)return;
    const rect=element.getBoundingClientRect();
    const height=Math.min(window.innerHeight*.65,32+all.reduce((total,entry)=>total+(entry.distance ? 36 : 24),0));
    setTip({
      x:Math.max(8,Math.min(window.innerWidth-292,rect.left)),
      y:Math.max(8,Math.min(window.innerHeight-height-8,rect.bottom+5)),
    });
  };
  return (
    <div
      ref={setNodeRef}
      data-calendar-date={day}
      data-mood={mood?.score}
      title={moodTitle}
      style={moodDetail?{"--mood-color":moodDetail.color} as React.CSSProperties:undefined}
      data-task-flag={all.some((entry)=>entry.flag==="red")?"red":all.some((entry)=>entry.flag==="yellow")?"yellow":undefined}
      className={`mini-date ${isOver ? "mini-date-over" : ""} ${day === today ? "is-today" : ""}`}
      onClick={(e) => {
        if (!(e.target as HTMLElement).closest("button")) props.onPick(day);
      }}
      onMouseEnter={event=>showTip(event.currentTarget)}
      onMouseLeave={() => setTip(null)}
    >
      <button
        className="calendar-date-button"
        onClick={() => props.onPick(day)}
        aria-label={`${day}${moodTitle?`: ${moodTitle}`:""}${all.length ? `: ${all.map((e) => e.title).join(" · ")}` : ""}`}
        onFocus={event=>showTip(event.currentTarget)}
        onBlur={() => setTip(null)}
      >
        <span>{Number(day.slice(-2))}</span>
      </button>
      {!props.large && all.length > 0 && <span className="mini-calendar-activity" aria-hidden="true"/>}
      {props.large && compact && all.length > 0 && (
        <span className="mini-dots">
          {own.length ? (
              <TaskDot
                tasks={own}
                day={day}
                color={all[0].color}
                onPick={props.onPick}
              />
            ) : (
              <i className="mini-dot" style={{ background: all[0].color }} />
            )}
        </span>
      )}
      {props.large && !compact && props.onCreate && (
        <button
          type="button"
          className="month-date-add"
          aria-label={`${day}: Termin erstellen`}
          title="Termin an diesem Tag erstellen"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            props.onCreate?.(day,event.detail?{x:event.clientX,y:event.clientY}:undefined);
          }}
        >
          +
        </button>
      )}
      {props.large && !compact && (
        <div className="month-entries">
          {monthEntries.map((e) =>
            e.todo ? (
              <PeriodTask
                key={e.id}
                compact
                abbreviated
                detail={[e.detail,e.distance].filter(Boolean).join("\n")}
                selectionIds={e.taskIds}
                todo={e.todo}
                onOpen={props.onOpen || (() => {})}
                onToggle={props.onToggle}
                onExtend={props.onExtend}
                onImportance={props.onImportance ? (important)=>props.onImportance?.(e.todo!,important) : undefined}
              />
            ) : (
              <div
                data-calendar-event={e.id}
                data-task-flag={e.flag}
                data-task-id={e.id}
                className="month-event"
                data-optional-event={e.imported?.optional || undefined}
                style={{"--event-color":e.color} as React.CSSProperties}
                key={e.id}
                title={[e.detail,e.distance].filter(Boolean).join("\n")}
              >
                <i style={{ background: e.color }} />

                <span>{calendarTitle(e.title)}</span>
                {e.imported?.optional && props.onEventAttend && <AttendanceCheck event={e.imported} onAttend={props.onEventAttend}/>}
              </div>
            ),
          )}
        </div>
      )}
      {tip &&
        createPortal(
          <div
            className="year-hover-card"
            role="tooltip"
            style={{ left: tip.x, top: tip.y }}
          >
            <strong>
              {parseDate(day).toLocaleDateString("de-DE", {
                weekday: "short",
                day: "numeric",
                month: "long",
              })}
            </strong>
            {all.map((e) => (
              <div key={e.id}>
                <i style={{ background: e.color }} />
                <time>{e.time || (e.imported?.allDay ? "Ganztägig" : "")}</time>
                <span>{e.title || "Termin ohne Titel"}
                  {e.distance && <small className="calendar-hover-distance">{e.distance}</small>}
                </span>
              </div>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}

function TaskDot({
  tasks,
  day,
  color,
  onPick,
}: {
  tasks: Todo[];
  day: string;
  color: string;
  onPick: (day: string) => void;
}) {
  const scope = useId();
  const first = tasks[0];
  const drag = useDraggable({
    id: `calendar-dot:${scope}:${first.id}`,
    data: { todoId: first.id },
  });
  return (
    <button
      ref={drag.setNodeRef}
      {...drag.attributes}
      {...drag.listeners}
      type="button"
      className="calendar-task-dot"
      data-task-id={first.id}
      data-task-ids={JSON.stringify(tasks.map((t) => t.id))}
      aria-label={`${day}: ${tasks.map((t) => t.title).join(" · ")}`}
      title={[...tasks.map((t) => t.title),futureAppointmentDistance(day)].filter(Boolean).join("\n")}
      style={{ touchAction: "none", opacity: drag.isDragging ? 0.4 : 1 }}
      onClick={(event) => {
        event.stopPropagation();
        onPick(day);
      }}
    >
      <i className="mini-dot" style={{ background: color }} />
    </button>
  );
}
