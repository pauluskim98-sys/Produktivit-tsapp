"use client";
import { createPortal } from "react-dom";
import { TaskPersonAvatar } from "./person-avatar";
import TaskPicture from "./task-picture";
import TaskImportanceButtons from "./task-importance-buttons";
import PeriodTask from "./period-task";
import { taskDay } from "@/lib/planner-day";
import { useEffect, useRef, useState } from "react";
import {
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";
import FitTitle from "./fit-title";
import { notePeriod } from "@/lib/note-todos";
import { NoteTodoCheck } from "./note-todo-board";
import { Check, GripVertical } from "lucide-react";
import { moodPresentation, type NotebookMood } from "@/lib/notebook-layout";
import type { Todo, CalendarEvent } from "@/lib/types";
import { zoneOccurs, type CalendarZone } from "@/lib/calendar-zones";
import { eventFlag, taskColorStyle, taskFlag, taskPriority } from "@/lib/task-colors";
import { eventPresentation, eventBlockTitle, importedEventDisplayTitle } from "@/lib/subjects";
import { calendarEventStartDay, dateKey, addDays, futureAppointmentDistance } from "@/lib/dates";
import type { CalendarPointer } from "@/lib/calendar-interactions";
import { eventTimeBlocks, resizeImportedEvent, type EventSchedule } from "@/lib/calendar/event-edit";
import {
  creationRange as rawCreationRange,
  appointmentTimeLabel,
  appointmentDurationLabel,
  MINUTE_HEIGHT,
  gridMinute as rawGridMinute,
  clockMinute as rawClockMinute,
  splitAtSix,
  toMinutes,
  toTime,
  taskSegment,
  layoutIntervals,
  resizeSchedule,
  scheduleAt,
} from "@/lib/schedule";
function gridMinute(minute: number) {
  return minute < 360 ? 1080 : rawGridMinute(minute);
}
function clockMinute(position: number) {
  return position >= 1080 ? 0 : rawClockMinute(position);
}
function creationRange(anchor: number, current: number) {
  const expand = (p: number) => (p >= 1080 ? 1080 + (p - 1080) * 6 : p);
  const compact = (p: number) => (p >= 1080 ? 1080 + (p - 1080) / 6 : p);
  const r = rawCreationRange(expand(anchor), expand(current));
  return { ...r, start: compact(r.start), end: compact(r.end) };
}
const DAYS = [
  "Montag",
  "Dienstag",
  "Mittwoch",
  "Donnerstag",
  "Freitag",
  "Samstag",
  "Sonntag",
];
export interface TimeChange {
  time: string;
  duration: number;
}
export type PendingCreation = {
  start: number;
  time: string;
  duration: number;
  days: string[];
  pauseTaskId?:string;
};
interface Props {
  days: Date[];
  moods?:Record<string,NotebookMood>;
  mobileDay: string;
  pendingCreation?:PendingCreation;
  todos: Todo[];
  events: CalendarEvent[];
  colors: Record<string, string>;
  renderUnscheduled: (day: string) => React.ReactNode;
  selected?: string | null;
  selectedIds?: string[];
  selectionMode?: boolean;
  onSelection?: (ids: string[]) => void;
  scale?: number;
  onOpen: (id: string) => void;
  onToggle: (todo:Todo)=>void;
  onImportance?: (todo:Todo,important:boolean)=>void;
  onResize: (todo: Todo, change: TimeChange) => Promise<void>;
  onExtend: (todo: Todo, days: string[]) => Promise<void>;
  onCreate: (
    day: string,
    time: string,
    duration?: number,
    days?: string[],
    drawn?: boolean,
    preview?:PendingCreation,
    pointer?:CalendarPointer,
  ) => void;
  onSelectSlot: (day: string, time: string) => void;
  onDayOpen: (day: string) => void;
  onJournalDay?: (day:string)=>void;
  targetSlot: { day: string; time: string } | null;
  onEvent: (event: CalendarEvent) => void;
  onEventSchedule: (event:CalendarEvent,schedule:EventSchedule)=>Promise<void>;
  onEventAttend: (event:CalendarEvent)=>void;
  calendarFilters?: React.ReactNode;
  zoneMode?: boolean;
  zones?: CalendarZone[];
  onZoneEdit?: (zone:CalendarZone)=>void;
  onZoneDelete?: (zone:CalendarZone)=>Promise<void>;
}
export function dragStartMinute(
  active: {
    rect: { current: { translated: { top: number } | null } };
    data: { current?: Record<string, unknown> };
  },
  activatorEvent: Event | null,
  delta: { y: number },
  gridTop: number,
  scale = MINUTE_HEIGHT,
) {
  const y =
    activatorEvent && "clientY" in activatorEvent
      ? Number(activatorEvent.clientY) + delta.y - gridTop
      : (active.rect.current.translated?.top ?? gridTop) - gridTop;
  // Timed blocks keep their grabbed offset; inbox tasks follow the pointer.
  const relative =
    active.data.current?.timed && active.rect.current.translated
      ? active.rect.current.translated.top - gridTop
      : y;
  return clockMinute(
    relative / scale +
      (active.data.current?.timed
        ? Number(active.data.current.travelBefore || 0)
        : 0),
  );
}
function ImportedTimedEvent({event,block,day,start,end,lane,lanes,scale,color,selected,onOpen,onSchedule,onAttend}:{
  event:CalendarEvent;block:{start:number;end:number};day:string;start:number;end:number;lane:number;lanes:number;scale:number;color:string;
  selected:boolean;onOpen:Props["onEvent"];onSchedule:Props["onEventSchedule"];
  onAttend:Props["onEventAttend"];
}){
  const first=new Date(event.start),last=new Date(event.end);
  const firstVisible=new Date(block.start),lastVisible=new Date(block.end);
  const blocks=eventTimeBlocks(event);
  const origin=firstVisible.getHours()*60+firstVisible.getMinutes();
  const ending=lastVisible.getHours()*60+lastVisible.getMinutes();
  const ownsStart=block.start===blocks[0]?.start && dateKey(firstVisible)===day && start===origin;
  const ownsEnd=block.end===blocks.at(-1)?.end && ((dateKey(lastVisible)===day && end===ending) ||
    (end===1440 && ending===0 && dateKey(addDays(lastVisible,-1))===day));
  const {setNodeRef,listeners,attributes,isDragging}=useDraggable({
    id:`calendar-event:${event.id}:${day}:${start}`,
    data:{calendarEventId:event.id,timed:true,day,travelBefore:(first.valueOf()-block.start)/60000},disabled:!ownsStart,
  });
  const resizeGesture=useRef<AbortController|null>(null);
  useEffect(()=>()=>resizeGesture.current?.abort(),[]);
  const [preview,setPreview]=useState<EventSchedule|null>(null);
  const [saving,setSaving]=useState(false);
  const startShift=preview ? (Date.parse(preview.start)-first.valueOf())/60000 : 0;
  const endShift=preview ? (Date.parse(preview.end)-last.valueOf())/60000 : 0;
  const shownStart=Math.max(360,Math.min(1440,start+(ownsStart?startShift:0)));
  const shownEnd=Math.min(1440,end+(ownsEnd?endShift:0));
  const timing=importedAppointmentTimeLabel(preview ? {
    start:new Date(block.start+(ownsStart?startShift*60000:0)).toISOString(),
    end:new Date(block.end+(ownsEnd?endShift*60000:0)).toISOString(),
  } : {start:new Date(block.start).toISOString(),end:new Date(block.end).toISOString()});
  async function commit(change:EventSchedule){
    setSaving(true);
    try {await onSchedule(event,change);}
    finally {setSaving(false);setPreview(null);}
  }
  function handle(edge:"start"|"end"){
    return <button type="button" className={`resize-handle resize-${edge}`} disabled={saving}
      aria-label={`${edge==="start"?"Beginn":"Ende"} von ${importedEventDisplayTitle(event.title)} ändern`}
      title="Ziehen oder Pfeiltasten: 15-Minuten-Schritte"
      onPointerDown={pointer=>{
        if(pointer.button!==0)return;
        pointer.stopPropagation();pointer.preventDefault();
        const scroller=pointer.currentTarget.closest<HTMLElement>(".timeline-scroll");
        const pointerId=pointer.pointerId;
        const initialY=pointer.clientY;
        const initialScroll=scroller?.scrollTop ?? 0;
        resizeGesture.current?.abort();
        const gesture=new AbortController();
        resizeGesture.current=gesture;
        const options={signal:gesture.signal};
        const amount=(event:PointerEvent)=>(event.clientY-initialY+(scroller?.scrollTop ?? 0)-initialScroll)/scale;
        window.addEventListener("pointermove",move=>{
          if(move.pointerId===pointerId)setPreview(resizeImportedEvent(event,edge,amount(move)));
        },options);
        window.addEventListener("pointerup",release=>{
          if(release.pointerId!==pointerId)return;
          gesture.abort();
          const delta=amount(release);
          if(Math.abs(delta)<7.5){setPreview(null);return;}
          const suppressClick=(click:MouseEvent)=>{click.preventDefault();click.stopPropagation();};
          window.addEventListener("click",suppressClick,{capture:true,once:true});
          window.setTimeout(()=>window.removeEventListener("click",suppressClick,true),0);
          void commit(resizeImportedEvent(event,edge,delta));
        },options);
        window.addEventListener("pointercancel",cancel=>{
          if(cancel.pointerId!==pointerId)return;
          gesture.abort();
          setPreview(null);
        },options);
        pointer.currentTarget.setPointerCapture(pointerId);
      }}
      onClick={click=>click.stopPropagation()}
      onKeyDown={key=>{
        if(key.key!=="ArrowUp" && key.key!=="ArrowDown")return;
        key.preventDefault();key.stopPropagation();
        void commit(resizeImportedEvent(event,edge,key.key==="ArrowUp"?-15:15));
      }}/>;
  }
  return <article ref={setNodeRef} className={`timed-event imported-timed-event ${selected?"is-selected":""}`}
    data-optional-event={event.optional || undefined}
    data-task-id={event.id} data-calendar-event={event.id} data-task-flag={eventFlag(event)}
    style={{top:gridMinute(shownStart)*scale,height:Math.max(14,(shownEnd-shownStart)*scale),
      left:`calc(${lane/lanes*100}% + 2px)`,width:`calc(${100/lanes}% - 5px)`,
      opacity:isDragging?0:undefined,"--event-color":color,borderLeftColor:color} as React.CSSProperties}>
    <span className="calendar-time-caption" data-changing={!!preview || undefined}>{timing}</span>
    <button type="button" className="imported-event-title" {...attributes} {...listeners} onClick={()=>onOpen(event)}
      title={[importedEventDisplayTitle(event.title),timing,event.location,futureAppointmentDistance(calendarEventStartDay(event))].filter(Boolean).join("\n")}>
      <FitTitle>{eventBlockTitle(importedEventDisplayTitle(event.title))}</FitTitle>
    </button>
    <span className="appointment-pause-strip" data-pause-task={event.id} title="Für eine Pause ziehen und „Pause“ eingeben" />
    {event.optional ? <AttendanceCheck event={event} onAttend={onAttend}/> : <>
      {ownsStart && handle("start")}
      {ownsEnd && handle("end")}
    </>}
  </article>;
}

export function importedAppointmentTimeLabel(event:Pick<CalendarEvent,"start"|"end">) {
  const first=new Date(event.start),last=new Date(event.end);
  const clock=(date:Date)=>toTime(date.getHours()*60+date.getMinutes());
  return appointmentTimeLabel(clock(first),Math.round((last.valueOf()-first.valueOf())/60000),clock(last));
}

export function AttendanceCheck({event,onAttend}:{event:CalendarEvent;onAttend:Props["onEventAttend"]}){
  return <input className="optional-attendance" type="checkbox" checked={false}
    data-attendance-check aria-label={`Teilgenommen: ${event.title}`}
    onChange={()=>onAttend(event)}/>;
}
function TimedTask({
  todo,
  day,
  start,
  end,
  offset,
  lane,
  lanes,
  onOpen,
  onToggle,
  onImportance,
  onResize,
  onExtend,
  scale = MINUTE_HEIGHT,
  selected,
}: {
  scale?: number;
  selected?: string | null;
  todo: Todo;
  day: string;
  start: number;
  end: number;
  offset: number;
  lane: number;
  lanes: number;
  onOpen: Props["onOpen"];
  onToggle: Props["onToggle"];
  onImportance?: Props["onImportance"];
  onResize: Props["onResize"];
  onExtend: Props["onExtend"];
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `scheduled:${todo.id}:${day}:${start < 360 ? "early" : "day"}`,
    data: {
      todoId: todo.id,
      timed: true,
      day,
      travelBefore: todo.travelBefore || 0,
    },
    disabled: offset !== 0,
  });
  const [preview, setPreview] = useState<TimeChange | null>(null),
    [saving, setSaving] = useState(false);
  const gesture = useRef<{
    edge: "start" | "end";
    y: number;
    scroll: number;
    scroller: HTMLElement | null;
    next: TimeChange;
  } | null>(null);
  const [extension, setExtension] = useState(0);
  const side = useRef<{
    x: number;
    day: string;
    left: number;
    right: number;
  } | null>(null);
  function sideHandle(edge: "left" | "right") {
    return (
      <button
        type="button"
        className={`side-handle side-${edge}`}
        aria-label={`${todo.title} nach ${edge === "left" ? "links" : "rechts"} auf weitere Tage erweitern`}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.stopPropagation();
          const bounds = e.currentTarget
            .closest("article")!
            .getBoundingClientRect();
          side.current = {
            x: e.clientX,
            day,
            left: bounds.left,
            right: bounds.right,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!side.current) return;
          const cols = Array.from(
            document.querySelectorAll<HTMLElement>("[data-day-grid]"),
          );
          const col = cols.find((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && e.clientX >= r.left && e.clientX < r.right;
          });
          if (col) {
            side.current.day = col.dataset.dayGrid!;
            const r = col.getBoundingClientRect();
            const own = side.current;
            setExtension(
              edge === "right"
                ? Math.max(0, r.right - own.right)
                : Math.min(0, r.left - own.left),
            );
          }
        }}
        onPointerUp={(e) => {
          const g = side.current;
          side.current = null;
          setExtension(0);
          e.currentTarget.releasePointerCapture(e.pointerId);
          if (!g || Math.abs(e.clientX - g.x) < 5) return;
          const keys = Array.from(
            document.querySelectorAll<HTMLElement>("[data-day-grid]"),
          )
            .map((el) => el.dataset.dayGrid!)
            .filter(
              (d) =>
                d !== day &&
                (edge === "right"
                  ? d > day && d <= g.day
                  : d < day && d >= g.day),
            );
          if (keys.length) void onExtend(todo, keys);
        }}
        onPointerCancel={() => {
          side.current = null;
          setExtension(0);
        }}
        onLostPointerCapture={() => {
          side.current = null;
          setExtension(0);
        }}
        onClick={(e) => e.stopPropagation()}
      />
    );
  }
  const shown = { ...todo, ...preview };
  const segment = taskSegment(shown, day)!;
  const early = start < 360;
  const displayedStart = Math.max(early ? 0 : 360, segment?.start ?? start),
    displayedEnd = Math.min(early ? 360 : 1440, segment?.end ?? end);
  const mainStart = toMinutes(shown.time) - segment.offset,
    mainEnd = mainStart + (shown.duration || 60);
  const length = Math.max(1, displayedEnd - displayedStart);
  const before =
    (Math.max(0, Math.min(displayedEnd, mainStart) - displayedStart) / length) *
    100;
  const after =
    (Math.max(0, displayedEnd - Math.max(displayedStart, mainEnd)) / length) *
    100;
  const originalStart = toMinutes(todo.time),
    originalEnd = originalStart + (todo.duration || 60);
  const endText =
    toTime(originalEnd % 1440) +
    (originalEnd >= 1440 ? ` +${Math.floor(originalEnd / 1440)} Tag(e)` : "");
  function begin(
    e: React.PointerEvent<HTMLButtonElement>,
    edge: "start" | "end",
  ) {
    if (saving || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const scroller = e.currentTarget.closest(
      ".timeline-scroll",
    ) as HTMLElement | null;
    gesture.current = {
      edge,
      y: e.clientY,
      scroll: scroller?.scrollTop || 0,
      scroller,
      next: { time: todo.time, duration: todo.duration || 60 },
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    if (!g) return;
    const bounds = g.scroller?.getBoundingClientRect();
    if (bounds && g.scroller) {
      if (e.clientY > bounds.bottom - 28) g.scroller.scrollTop += 12;
      else if (e.clientY < bounds.top + 100) g.scroller.scrollTop -= 12;
    }
    g.next = resizeSchedule(
      todo.time,
      todo.duration || 60,
      g.edge,
      (e.clientY - g.y + (g.scroller?.scrollTop || 0) - g.scroll) / scale,
      offset,
    );
    setPreview(g.next);
  }
  async function commit(change: TimeChange) {
    setSaving(true);
    try {
      await onResize(todo, change);
    } finally {
      setSaving(false);
      setPreview(null);
    }
  }
  function finish(e: React.PointerEvent<HTMLButtonElement>) {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    if (g.next.time !== todo.time || g.next.duration !== (todo.duration || 60))
      void commit(g.next);
    else setPreview(null);
  }
  function handle(edge: "start" | "end") {
    return (
      <button
        type="button"
        style={
          edge === "start" ? { top: `${before}%` } : { bottom: `${after}%` }
        }
        className={`resize-handle resize-${edge}`}
        aria-label={`${edge === "start" ? "Beginn" : "Ende"} von ${todo.title} ändern`}
        title="Ziehen oder Pfeiltasten: 15-Minuten-Schritte"
        disabled={saving}
        onPointerDown={(e) => begin(e, edge)}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={() => {
          gesture.current = null;
          setPreview(null);
        }}
        onLostPointerCapture={() => {
          if (gesture.current) {
            gesture.current = null;
            setPreview(null);
          }
        }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            e.stopPropagation();
            void commit(
              resizeSchedule(
                todo.time,
                todo.duration || 60,
                edge,
                e.key === "ArrowDown" ? 15 : -15,
                offset,
              ),
            );
          }
        }}
      />
    );
  }
  return (
    <article
      ref={setNodeRef}
      className={`timed-task ${selected === todo.id ? "is-selected" : ""} color-${todo.color || "green"} ${todo.done ? "is-done" : ""} ${preview ? "is-resizing" : ""} ${saving ? "is-saving" : ""}`}
      data-task-flag={taskFlag(taskPriority(todo))}
      style={{
        ...taskColorStyle(todo.color),
        top: gridMinute(displayedStart) * scale,
        height: Math.max(8, (displayedEnd - displayedStart) * scale),
        left: `calc(${(lane / lanes) * 100}% + 2px + ${Math.min(0, extension)}px)`,
        width: `calc(${100 / lanes}% - 5px + ${Math.abs(extension)}px)`,
        zIndex: extension ? 20 : undefined,
        opacity: isDragging ? 0 : 1,
        "--calendar-group-color":todo.calendarGroupColor,
      } as React.CSSProperties}
      data-task-id={todo.id}
      title={[todo.title || "Termin ohne Titel",appointmentTimeLabel(todo.time,todo.duration || 60,endText),
        futureAppointmentDistance(todo.plannedDate)].filter(Boolean).join("\n")}
    >
      <span className="calendar-time-caption" data-changing={!!preview || undefined}>
        {appointmentTimeLabel(shown.time,shown.duration || 60)}
      </span>
      {before > 0 && (
        <button
          className="travel-part travel-before"
          style={{ height: `${before}%` }}
          onClick={() => onOpen(todo.id)}
          title={`Hinweg · ${todo.travelBefore} Min.`}
        >
          Hinweg
        </button>
      )}
      {after > 0 && (
        <button
          className="travel-part travel-after"
          style={{ height: `${after}%` }}
          onClick={() => onOpen(todo.id)}
          title={`Rückweg · ${todo.travelAfter} Min.`}
        >
          Rückweg
        </button>
      )}
      {!segment?.continuesBefore &&
        displayedStart === (segment?.start ?? start) &&
        handle("start")}
      {notePeriod(todo) && <button type="button" className="timed-check" style={{top:`calc(${before}% + 5px)`}} aria-label={todo.done?"To-do wieder öffnen":"To-do abhaken"} aria-pressed={todo.done} onClick={()=>onToggle(todo)}>{todo.done && <Check size={12}/>}</button>}
      <button
        data-calendar-task={todo.id}
        className="timed-main"
        style={{ top: `${before}%`, bottom: `${after}%` }}
        {...attributes}
        {...listeners}
        onClick={() => onOpen(todo.id)}
        aria-label={`${todo.title || "Termin ohne Titel"}, ${shown.time}, ${appointmentDurationLabel(shown.duration || 60)}`}
      >
        {todo.title && <><TaskPersonAvatar todo={todo} small /><TaskPicture todo={todo} /></>}
        <FitTitle>
          {segment?.continuesBefore ? "↳ " : ""}
          {todo.title}
        </FitTitle>
      </button>
      <span className="appointment-pause-strip" data-pause-task={todo.id} title="Für eine Pause ziehen und „Pause“ eingeben" />
      {onImportance && <TaskImportanceButtons onChange={(important)=>onImportance(todo,important)}/>}
      {!segment?.continuesAfter &&
        displayedEnd === (segment?.end ?? end) &&
        handle("end")}
      {offset === 0 && (
        <>
          {sideHandle("left")}
          {sideHandle("right")}
        </>
      )}
    </article>
  );
}
function TimeColumn({
  day,
  todos,
  events,
  colors,
  onCreate,
  onOpen,
  onToggle,
  onImportance,
  onResize,
  onExtend,
  onEvent,
  onEventSchedule,
  onEventAttend,
  onSelectSlot,
  targetSlot,
  scale = MINUTE_HEIGHT,
  selected,
  selectedIds,
  zoneMode,
  zones,
  onZoneEdit,
  onZoneDelete,
}: Omit<Props, "days" | "mobileDay" | "renderUnscheduled"> & { day: string }) {
  const { setNodeRef } = useDroppable({
    id: `timegrid:${day}`,
    data: { kind: "timegrid", day },
  });
  const items: {
    id: string;
    start: number;
    end: number;
    todo?: Todo;
    event?: CalendarEvent;
    block?:{start:number;end:number};
    unscheduled?: Todo[];
    offset?: number;
  }[] = [];
  const unscheduled=todos.filter((todo)=>!todo.time && taskDay(todo)===day).sort((a,b)=>a.position-b.position);
  if(unscheduled.length)items.push({id:`untimed:${day}`,start:360,end:360+Math.ceil(Math.min(150,unscheduled.length*28+4)/scale),unscheduled});
  for (const todo of todos) {
    const seg = taskSegment(todo, day);
    if (seg)
      for (const part of splitAtSix(seg.start, seg.end).filter(
        (p) => p.start >= 360,
      ))
        items.push({ id: `${todo.id}:${part.start}`, ...seg, ...part, todo });
  }
  const midnight = new Date(`${day}T00:00:00`),
    nextMidnight = new Date(midnight);
  nextMidnight.setDate(nextMidnight.getDate() + 1);
  for (const event of events.filter(item=>!item.allDay)) {
    for (const block of eventTimeBlocks(event)) {
      const start = new Date(block.start), end = new Date(block.end);
      if (start >= nextMidnight || end <= midnight) continue;
      items.push({
        id: event.id,
        start: start < midnight ? 0 : start.getHours() * 60 + start.getMinutes(),
        end: end >= nextMidnight ? 1440 : end.getHours() * 60 + end.getMinutes(),
        event, block,
      });
    }
  }
  const segments = items.flatMap((item) =>
      item.event
        ? splitAtSix(item.start, item.end)
            .filter((p) => p.start >= 360)
            .map((part) => ({
              ...item,
              ...part,
              id: `${item.id}:${part.start}`,
            }))
        : [item],
  );
  const layout = [
    ...segments.filter(item=>item.event?.optional).map(item=>({...item,lane:0,lanes:1})),
    ...layoutIntervals(segments.filter(item=>!item.event?.optional)),
  ];
  return (
    <div
      className="time-column"
      data-day-grid={day}
      data-minute-height={scale}
      ref={setNodeRef}
      style={{ height: 1140 * scale }}
      onDoubleClick={(e) => {
        if (zoneMode || (e.target as HTMLElement).closest("button,article")) return;
        const minutes =
          (e.clientY - e.currentTarget.getBoundingClientRect().top) / scale;
        onCreate(day, scheduleAt(clockMinute(minutes)).time, undefined, undefined, false, undefined,{x:e.clientX,y:e.clientY});
      }}
    >
      {zones?.filter((zone)=>zoneOccurs(zone,day)).flatMap((zone)=>splitAtSix(zone.start,zone.end).map((part)=>{
        const night=part.start<360;
        const top=night?1080+part.start/6:part.start-360;
        const height=(part.end-part.start)/(night?6:1);
        return <ZoneBlock key={`${zone.id}:${part.start}`} zone={zone} day={day} night={night} top={top*scale} height={height*scale} onEdit={onZoneEdit} onDelete={onZoneDelete}/>;
      }))}
      {Array.from({ length: 18 }, (_, i) => {
        const hour = (i + 6) % 24;
        return (
          <button
            key={hour}
            className="time-slot"
            style={{ top: gridMinute(hour * 60) * scale, height: 60 * scale }}
            tabIndex={-1}
            aria-label={`Aufgabe am ${day} um ${toTime(hour * 60)} erstellen`}
            onClick={(e) => {
              const minutes =
                (e.clientY -
                  e.currentTarget.parentElement!.getBoundingClientRect().top) /
                scale;
              onCreate(day, scheduleAt(clockMinute(minutes)).time, 60, undefined, false, undefined,{x:e.clientX,y:e.clientY});
            }}
            onDoubleClick={(e) => {
              const minutes =
                (e.clientY -
                  e.currentTarget.parentElement!.getBoundingClientRect().top) /
                scale;
              onCreate(day, scheduleAt(clockMinute(minutes)).time, undefined, undefined, false, undefined,{x:e.clientX,y:e.clientY});
            }}
          />
        );
      })}
      <div
        className="night-strip"
        style={{ top: 1080 * scale, height: 60 * scale }}
      >
        <button
          className="night-create"
          aria-label={`Aufgabe am ${day} in der Nacht erstellen`}
          onClick={e => onCreate(day, "00:00", 360, undefined, false, undefined,e.detail?{x:e.clientX,y:e.clientY}:undefined)}
        />
        {todos
          .filter((t) => {
            const seg = taskSegment(t, day);
            return seg && seg.start < 360;
          })
          .map((t) => (
            <div className="night-task-wrap" data-task-id={t.id} key={t.id}>
            {notePeriod(t) && <button type="button" className="calendar-note-check" aria-label={`${t.title} abhaken`} aria-pressed={t.done} onClick={()=>onToggle(t)}><NoteTodoCheck done={t.done}/></button>}
            <button
              data-calendar-task={t.id}
              className={`night-task color-${t.color || "green"}`}
              data-task-flag={taskFlag(taskPriority(t))}
              style={{...taskColorStyle(t.color),"--calendar-group-color":t.calendarGroupColor} as React.CSSProperties}
              onClick={() => onOpen(t.id)}
              title={[`${t.time} · ${t.title}`,futureAppointmentDistance(t.plannedDate)].filter(Boolean).join("\n")}
            >
              <TaskPersonAvatar todo={t} small />
              <TaskPicture todo={t} />
              {t.title}
            </button>{onImportance && <TaskImportanceButtons onChange={(important)=>onImportance(t,important)}/>}</div>
          ))}
        {events
          .filter(
            (e) =>
              !e.allDay &&
              eventTimeBlocks(e).some(block=>block.start < +new Date(`${day}T06:00:00`) && block.end > +midnight),
          )
          .map((e) => (
            <div key={e.id} className="optional-event-row" data-optional-event={e.optional || undefined}>
            <button
              className="night-task imported-night-task"
              style={{"--event-color":eventPresentation(e,colors[e.connectionId]).color} as React.CSSProperties}
              data-calendar-event={e.id}
              data-task-flag={eventFlag(e)}
              data-task-id={e.id}
              onClick={() => onEvent(e)}
              title={[importedEventDisplayTitle(e.title),importedAppointmentTimeLabel(e),e.location,futureAppointmentDistance(calendarEventStartDay(e))].filter(Boolean).join("\n")}
            >
              {importedEventDisplayTitle(e.title)}
            </button>
            {e.optional && <AttendanceCheck event={e} onAttend={onEventAttend}/>}
            </div>
          ))}
      </div>
      {layout.map((item) =>
        item.unscheduled ? <div key={item.id} className="untimed-calendar-stack" aria-label="Tagesaufgaben ohne Uhrzeit" style={{top:gridMinute(item.start)*scale,height:(item.end-item.start)*scale,left:`calc(${(item.lane/item.lanes)*100}% + 2px)`,width:`calc(${100/item.lanes}% - 5px)`}}>{item.unscheduled.map((todo)=><PeriodTask key={todo.id} todo={todo} compact
          detail={[todo.title,futureAppointmentDistance(day)].filter(Boolean).join("\n")} onOpen={onOpen} onToggle={onToggle}
          onImportance={onImportance?(important)=>onImportance(todo,important):undefined}/>)}</div> : item.todo ? (
          <TimedTask
            key={item.id}
            todo={item.todo}
            day={day}
            start={item.start}
            end={item.end}
            offset={item.offset || 0}
            lane={item.lane}
            lanes={item.lanes}
            onOpen={onOpen}
            onToggle={onToggle}
            onImportance={onImportance}
            onResize={onResize}
            onExtend={onExtend}
            scale={scale}
            selected={
              selectedIds?.includes(item.todo.id) ? item.todo.id : selected
            }
          />
        ) : (
          <ImportedTimedEvent key={item.id} event={item.event!} block={item.block!} day={day} start={item.start}
            end={item.end} lane={item.lane} lanes={item.lanes} scale={scale}
            color={eventPresentation(item.event!,colors[item.event!.connectionId]).color}
            selected={selected===item.event!.id || !!selectedIds?.includes(item.event!.id)}
            onOpen={onEvent} onSchedule={onEventSchedule} onAttend={onEventAttend}/>
        ),
      )}
    </div>
  );
}

function ZoneBlock({zone,day,night,top,height,onEdit,onDelete}:{
  zone:CalendarZone;day:string;night:boolean;top:number;height:number;onEdit?:Props["onZoneEdit"];onDelete?:Props["onZoneDelete"];
}) {
  const [menu,setMenu]=useState<{x:number;y:number}|null>(null);
  const [deleting,setDeleting]=useState(false);
  const menuRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!menu)return;
    const outside=(event:PointerEvent)=>{if(!menuRef.current?.contains(event.target as Node))setMenu(null);};
    const key=(event:KeyboardEvent)=>{if(event.key==="Escape")setMenu(null);};
    document.addEventListener("pointerdown",outside);document.addEventListener("keydown",key);
    menuRef.current?.querySelector("button")?.focus();
    return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",key);};
  },[menu]);
  const drag=useDraggable({id:`calendar-zone:${zone.id}:${day}:${night}`,data:{kind:"calendar-zone",zone,day,night}});
  const style={
    top,height,"--zone-color":zone.color,
    transform:drag.transform ? `translate3d(${drag.transform.x}px,${drag.transform.y}px,0)` : undefined,
    zIndex:drag.isDragging?9:undefined,
  } as React.CSSProperties;
  return <div className={`calendar-zone ${zone.outline?"zone-outline":""}`} style={style}>
    <button ref={drag.setNodeRef} type="button" className="calendar-zone-label" {...drag.attributes} {...drag.listeners}
      onContextMenu={event=>{if(!onDelete)return;event.preventDefault();event.stopPropagation();setMenu({x:Math.max(8,Math.min(innerWidth-150,event.clientX)),y:Math.max(8,Math.min(innerHeight-50,event.clientY))});}}
      onClick={()=>onEdit?.(zone)} title={`${zone.name} · Ziehen zum Verschieben · Klick zum Bearbeiten`}>{zone.name}</button>
  </div>;
}
export default function Timeline(props: Props) {
  const scroll = useRef<HTMLDivElement>(null);
  const selectGesture = useRef<{
    x: number;
    y: number;
    pointer: number;
  } | null>(null);
  const [selectionRect, setSelectionRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const updateSelection = (x: number, y: number) => {
    const g = selectGesture.current;
    if (!g) return;
    setSelectionRect({
      left: Math.min(x, g.x),
      top: Math.min(y, g.y),
      width: Math.abs(x - g.x),
      height: Math.abs(y - g.y),
    });
  };

  type Draw = {
    pointer: number;
    x: number;
    y: number;
    anchor: number;
    day: string;
    endDay: string;
    current: number;
    moved: boolean;
    pauseTaskId?:string;
  };
  const drawing = useRef<Draw | null>(null);
  const [draft, setDraft] = useState<Draw | null>(null);
  const suppressClick = useRef(false);
  const cancelDraw = () => {
    drawing.current = null;
    setDraft(null);
  };
  useEffect(() => {
    const cancel = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancelDraw();
    };
    window.addEventListener("keydown", cancel);
    window.addEventListener("blur", cancelDraw);
    return () => {
      window.removeEventListener("keydown", cancel);
      window.removeEventListener("blur", cancelDraw);
    };
  }, []);
  const updateDraw = (x: number, y: number) => {
    const d = drawing.current;
    if (!d || !scroll.current) return;
    const columns = Array.from(
      scroll.current.querySelectorAll<HTMLElement>("[data-day-grid]"),
    ).filter((el) => el.getBoundingClientRect().width > 0);
    const column =
      columns.find((el) => {
        const r = el.getBoundingClientRect();
        return x >= r.left && x < r.right;
      }) ||
      (x < (columns[0]?.getBoundingClientRect().left ?? 0)
        ? columns[0]
        : columns.at(-1));
    if (!column) return;
    const moved = d.moved || Math.hypot(x - d.x, y - d.y) >= 5;
    drawing.current = {
      ...d,
      endDay: column.dataset.dayGrid!,
      current: Math.max(
        0,
        Math.min(1140, (y - column.getBoundingClientRect().top) / scale),
      ),
      moved,
    };
    setDraft(moved ? drawing.current : null);
  };
  const now = new Date();
  const [tick, setTick] = useState(0);
  const [scale, setScale] = useState(MINUTE_HEIGHT);
  useEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const resize = () => {
      const head =
        el.querySelector(".timeline-head")?.getBoundingClientRect().height ||
        90;
      setScale(Math.max(0.25, (el.clientHeight - head - 14) / 1140));
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    const head = el.querySelector(".timeline-head");
    if (head) observer.observe(head);
    resize();
    const timer = setInterval(() => setTick((t) => t + 1), 60000);
    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, []);
  return (
    <div
      className={`timeline-scroll ${props.days.length===1?"timeline-single-day":""} ${props.selectionMode ? "selection-mode" : ""} ${props.zoneMode ? "zone-mode" : ""}`}
      tabIndex={0}
      ref={scroll}
      aria-label="Wochenkalender mit Stundenraster"
      data-clock-tick={tick}
      onPointerDownCapture={(e) => {
        if (e.pointerType === "touch" && !props.zoneMode) return;
        if (
          props.selectionMode &&
          e.button === 0 &&
          (e.target as HTMLElement).closest(".timeline-body")
        ) {
          e.preventDefault();
          e.stopPropagation();
          selectGesture.current = {
            x: e.clientX,
            y: e.clientY,
            pointer: e.pointerId,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          updateSelection(e.clientX, e.clientY);
          return;
        }
        const target=e.target as HTMLElement;
        const column=target.closest<HTMLElement>("[data-day-grid]");
        const pauseTaskId=target.closest<HTMLElement>("[data-pause-task]")?.dataset.pauseTask;
        if(e.button!==0 || !column || target.closest(".calendar-zone-label") ||
          (!props.zoneMode && !pauseTaskId && !target.closest(".time-slot")))return;
        if(props.zoneMode){e.preventDefault();e.stopPropagation();}
        e.currentTarget.focus({preventScroll:true});
        const anchor = (e.clientY - column.getBoundingClientRect().top) / scale;
        suppressClick.current = false;
        drawing.current = {
          pointer: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          anchor,
          current: anchor,
          day: column.dataset.dayGrid!,
          endDay: column.dataset.dayGrid!,
          moved: false,
          pauseTaskId,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (selectGesture.current) {
          updateSelection(e.clientX, e.clientY);
          return;
        }
        if (drawing.current?.pointer !== e.pointerId) return;
        updateDraw(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (selectGesture.current) {
          const g = selectGesture.current;
          const left = Math.min(g.x, e.clientX),
            right = Math.max(g.x, e.clientX),
            top = Math.min(g.y, e.clientY),
            bottom = Math.max(g.y, e.clientY);
          const ids = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>("[data-task-id]"),
          )
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return (
                r.width > 0 &&
                r.right >= left &&
                r.left <= right &&
                r.bottom >= top &&
                r.top <= bottom
              );
            })
            .map((el) => el.dataset.taskId!);
          selectGesture.current = null;
          setSelectionRect(null);
          suppressClick.current = true;
          e.currentTarget.releasePointerCapture(e.pointerId);
          props.onSelection?.([...new Set(ids)]);
          return;
        }
        const d = drawing.current;
        if (!d || d.pointer !== e.pointerId) return;
        updateDraw(e.clientX, e.clientY);
        const final = drawing.current!;
        cancelDraw();
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId);
        if (final.moved) {
          suppressClick.current = true;
          const range = creationRange(final.anchor, final.current);
          const days = props.days
            .map(dateKey)
            .filter(
              (day) =>
                day >= [final.day, final.endDay].sort()[0] &&
                day <= [final.day, final.endDay].sort()[1],
            );
          props.onCreate(days[0], range.time, range.duration, days, true,{
            days,start:range.start,time:range.time,duration:range.duration,pauseTaskId:final.pauseTaskId,
          },{x:e.clientX,y:e.clientY});
        } else {
          // Pointer capture targets the container on release, so handle taps here.
          suppressClick.current = true;
          const event=d.pauseTaskId ? props.events.find(event=>event.id===d.pauseTaskId) : undefined;
          if(event)props.onEvent(event);
          else if(d.pauseTaskId)props.onOpen(d.pauseTaskId);
          else props.onCreate(d.day, scheduleAt(clockMinute(d.anchor)).time, 60, undefined, false, undefined,{x:e.clientX,y:e.clientY});
        }
      }}
      onPointerCancel={() => {
        cancelDraw();
        selectGesture.current = null;
        setSelectionRect(null);
      }}
      onLostPointerCapture={() => {
        cancelDraw();
        selectGesture.current = null;
        setSelectionRect(null);
      }}
      onClickCapture={(e) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      style={{ "--hour-height": `${scale * 60}px` } as React.CSSProperties}
    >
      {selectionRect && (
        <div className="selection-rectangle" style={selectionRect} />
      )}
      <div className="timeline-head">
        <div className="timeline-gutter-head">
          {props.calendarFilters}
        </div>
        {props.days.map((date) => {
          const day = dateKey(date);
          const weekday=DAYS[(date.getDay()+6)%7];
          return (
            <section
              key={day}
              data-mood={props.moods?.[day]?.score}
              style={props.moods?.[day]?{"--mood-color":moodPresentation(props.moods[day]).color} as React.CSSProperties:undefined}
              className={`timeline-day-head ${day === props.mobileDay ? "mobile-active" : ""} ${day === dateKey(new Date()) ? "is-today" : ""}`}
            >
              <div className="timeline-date">
                <button type="button" className="timeline-journal-day" aria-label={`Tagebuch: ${weekday}, ${day}`}
                  onClick={()=>props.onJournalDay?.(day)}>{weekday}</button>
                {day === dateKey(new Date()) && <em>Heute</em>}
                <button type="button" className="timeline-plan-day" aria-label={`${weekday}, ${day} planen`}
                  onClick={()=>props.onDayOpen(day)}><b>{date.getDate()}</b></button>
              </div>
              <div className="unscheduled-tasks">
                {props.renderUnscheduled(day)}
              </div>
            </section>
          );
        })}
      </div>
      <div className="timeline-body">
        <div className="time-axis" style={{ height: 1140 * scale }}>
          {Array.from({ length: 19 }, (_, i) => {
            const h = (i + 6) % 24;
            return (
              <span key={i} style={{ top: i * 60 * scale }}>
                {i === 18 ? "Nacht" : toTime(h * 60)}
              </span>
            );
          })}
        </div>
        {props.days.map((date) => {
          const day = dateKey(date);
          return (
            <div
              data-mood={props.moods?.[day]?.score}
              style={props.moods?.[day]?{"--mood-color":moodPresentation(props.moods[day]).color} as React.CSSProperties:undefined}
              className={`timeline-day ${day === props.mobileDay ? "mobile-active" : ""} ${day === dateKey(new Date()) ? "is-today" : ""}`}
              key={day}
            >
              <TimeColumn {...props} day={day} scale={scale} />
              {day===dateKey(now) && <div className="now-line"
                aria-label={`Aktuelle Uhrzeit ${toTime(now.getHours()*60+now.getMinutes())}`}
                style={{top:gridMinute(now.getHours()*60+now.getMinutes())*scale}}><i/></div>}
              {(() => {
                const active = draft && day >= [draft.day,draft.endDay].sort()[0] &&
                  day <= [draft.day,draft.endDay].sort()[1] ? creationRange(draft.anchor,draft.current) : null;
                const pending = !draft && props.pendingCreation?.days.includes(day) ? props.pendingCreation : null;
                const range=active ?? pending;
                if(!range)return null;
                return <div className="creation-preview" data-pending={pending ? "true" : undefined}
                  style={{top:range.start*scale,height:Math.max(8,range.duration*scale)}}>
                  <span>{appointmentTimeLabel(range.time,range.duration)}</span>
                </div>;
              })()}
            </div>
          );
        })}
      </div>
    </div>
  );
}
