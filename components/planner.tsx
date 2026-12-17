"use client";
import { TaskPersonAvatar } from "./person-avatar";
import { changedTaskFields, applySeriesEdit } from "@/lib/series-edit";
import { priorityOrder } from "@/lib/priority-order";
import { goBackView, goForwardView, useViewHistory } from "@/lib/view-history";
import Statistics from "./statistics";
import PeriodReview from "./period-review";
import { isCompletedReviewWeek, recentReviewCutoff } from "@/lib/period-review";
import { useAreaSelection } from "./use-area-selection";
import {
  installHistory,
  record,
  travel,
  historySize,
} from "@/lib/client-history";
import ReminderSetup from "./reminder-setup";
import { AppointmentNotices, AppointmentReminderSettings, useAppointmentReminders } from "./appointment-reminders";
import { reminderMinutes, reminderOptions } from "@/lib/appointment-reminders";
import LifeInbox from "./life-inbox";
import CalendarTabs from "./calendar-tabs";
import ZoneEditor from "./zone-editor";
import { RepeatPicker, RepeatDays, RepeatInterval, RepeatWeeks } from "./repeat-picker";
import type { CalendarZone } from "@/lib/calendar-zones";
import { parseQuadrant } from "@/lib/eisenhower";
import { quadrantOf, withQuadrant } from "@/lib/eisenhower";
import { calendarWeekdayKey, hasMatchingCalendarWeekday, nativeCalendarDefaults, nativeGroupColor, resolveImportedSeries, type NativeCalendarConfig } from "@/lib/calendar/overrides";
import { importedEventPause, moveImportedEvent, type EventSchedule } from "@/lib/calendar/event-edit";
import { taskImportant, type TaskPeriod } from "./period-task-grid";
import NotebookNavigation, { notebookTitle } from "./notebook-navigation";
import { dayHeaderNoteKey, notebookColumnParent, notebookFolder, notebookPeriodKey, notebookPeriodLabels, notebookPeriodOf, notebookPeriods, replaceNotebookPeriod, stepNotebookPeriod, type NotebookPeriod } from "@/lib/notebook";
import { autoSchedule, scheduleUntimedOnSave } from "@/lib/auto-schedule";
import { goalRange } from "@/lib/goals";
import ResourceDrawer from "./resource-drawer";
import InboxNotes from "./inbox-notes";
import NotebookColumns from "./notebook-columns";
import { moodPointText, readJournalMood, readJournalMoodEntry } from "@/lib/journal-layout";
import NotebookJournal from "./notebook-journal";
import CalendarSearch, { type CalendarSearchResult } from "./calendar-search";
import CalendarSubscriptionSettings from "./calendar-subscription-settings";
import NotebookAddRow from "./notebook-add-row";
import ColorSwatches from "./color-swatches";
import { addNotebookColumns, applyNotebookTemplate, defaultNotebookLayout, initialNotebookSession, notebookColumnKey, notebookFeatures, readNotebookSession, updateWeeklyNotebookLayout, weeklyNotebookLayout, moodPresentation, type NotebookLesson, type NotebookMood, type NotebookColumn, type NotebookLayout, type NotebookTemplate } from "@/lib/notebook-layout";
import { usePreviewHover } from "./use-preview-hover";
import { usePeriodPreviewScroll } from "./use-period-preview-scroll";
import NoteSettings from "./note-settings";
import { defaultNotePreferences, noteFonts, notePeriods, notePeriod, waitingNoteTodo, putInNoteTodo, type NotePeriod, type NotePreferences } from "@/lib/note-todos";
import PlannerNotepad, { copyNotebookLines, moveNotebookChecklist, type ChecklistDrop, type NotebookChecklistSource, legacyNoteTodoId, notebookColumnHeading, notebookHeadingSelectionId, noteWithTasks, readNoteLines, type RegisterNotebookSelection } from "./planner-notepad";
import { CalendarEventEditor, CalendarOptions } from "./calendar-editor";
import { useAutosaveText } from "./use-autosave-text";
import TaskImportanceButtons from "./task-importance-buttons";
import { taskDay, plannerPeriodTags, parkTask, parkedNoteTag, restoreParkedTask, isFlexibleTask } from "@/lib/planner-day";
import ColorPicker from "./task-color-picker";
import TaskDescription from "./task-description";
import TaskPicture from "./task-picture";
import AddressInput from "./address-input";
import { mapsDirections } from "@/lib/maps-directions";
import { placeQueries, type PlaceProposal } from "@/lib/place-search";
import { useActionHints } from "./use-action-hints";
import {
  useShortcutPreferences,
  ShortcutWelcome,
  ShortcutSettings,
} from "./shortcut-hints";
import { TASK_COLOR_HEX, TASK_COLOR_VALUES, eventFlag, isExamAppointment, taskColorForKey, taskColorStyle, taskPriority, type TaskColor } from "@/lib/task-colors";
import ScheduleFields from "./schedule-fields";
import TimeInput from "./time-input";
import TodoistSettings from "./todoist-settings";
import {
  addressFromText,
  mapsAddress,
  phonesFromText,
  phoneLink,
} from "@/lib/addresses";
import { pastedImage, prepareScreenshot } from "@/lib/pasted-image";
import ScreenshotImportReview from "./screenshot-import-review";
import {
  parseScreenshotImport,
  screenshotOccurrences,
  screenshotTasks,
  type ScreenshotEvent,
  type ScreenshotImport,
} from "@/lib/screenshot-import";
import { appointmentSpanKey, parseAppointmentInput, parseRecurringAppointmentInput, parseTypedAppointmentTitle } from "@/lib/appointment-input";
import { repeatDates } from "@/lib/repeat";
import { usePanelSwipe } from "./use-panel-swipe";
import DayPanel from "./day-panel";
import { CalendarOverview } from "./calendar-overview";
import {
  nextTask,
  shiftTasks,
  moveTaskGroup,
  periodRange,
  stepCalendarPeriod,
  placeCalendarEditor,
  type CalendarPointer,
} from "@/lib/calendar-interactions";
import { eventPresentation, importedEventDisplayTitle } from "@/lib/subjects";
import AiPlanner, { AiConnection } from "./ai-planner";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAnchoredCalendarPanel } from "./use-anchored-calendar-panel";
import AppointmentScopeDialog from "./appointment-scope-dialog";
import { isNotepadShortcut } from "@/lib/notepad-shortcut";
import {
  DndContext,
  MeasuringStrategy,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDroppable,
  closestCorners,
  pointerWithin,
  type DragEndEvent,
  type DragMoveEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowLeft,
  Paperclip,
  ArrowRight,
  CalendarDays,
  CalendarClock,
  Check,
  ChevronDown,
  Flag,
  Circle,
  Bell,
  Bookmark,
  Clock3,
  GripVertical,
  Inbox,
  Layers2,
  Loader2,
  Moon,
  Plus,
  Play,
  Search,
  Settings2,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  X,
  FileText,
  ExternalLink,
  RefreshCw,
  Download,
  Upload,
  CheckCheck,
} from "lucide-react";
import Timeline, { AttendanceCheck, dragStartMinute, importedAppointmentTimeLabel, type TimeChange } from "./timeline";
import type { PendingCreation } from "./timeline";
import { appointmentTimeLabel, gridMinute, scheduleAt, toMinutes } from "@/lib/schedule";
import { pauseAppointment } from "@/lib/calendar/appointment-pause";
import { withinCalendarDragLane } from "@/lib/calendar-interactions";
import CategoryIcon from "./category-icon";
import { lifeTabs, baseLifeTabs } from "@/lib/life-tabs";
import type { LifeState } from "@/lib/life";
import { applyTaskTemplate, findAppointmentCore, type TaskTemplate } from "@/lib/task-templates";
import { useDialog } from "./use-dialog";
import { isTitleKey, typeTitle } from "./type-title";
import type { AppState, Todo, ChatMessage, CalendarEvent } from "@/lib/types";
import { addDays, calendarEventStartDay, dateKey, futureAppointmentDistance, monday, parseDate, weekNumber } from "@/lib/dates";
const DAYS = [
  "Montag",
  "Dienstag",
  "Mittwoch",
  "Donnerstag",
  "Freitag",
  "Samstag",
  "Sonntag",
];
const PRIORITIES = {
  none: "Keine",
  low: "Niedrig",
  medium: "Mittel",
  high: "Hoch",
};
const EMPTY: AppState = {
  todos: [],
  events: [],
  connections: [],
  dayNotes: {},
  aiAvailable: false,
};
async function api(url: string, body?: unknown) {
  const res = await fetch(
    url,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          keepalive: url === "/api/notes",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Die Anfrage ist fehlgeschlagen.");
  return data;
}
function newTodo(
  title: string,
  plannedDate: string | null,
  position: number,
): Todo {
  return {
    id: crypto.randomUUID(),
    title,
    description: "",
    notes: "",
    done: false,
    priority: "low",
    plannedDate,
    time: "",
    deadline: null,
    duration: null,
    tags: [],
    subtasks: [],
    position,
    createdAt: new Date().toISOString(),
  };
}
function IconButton({
  title,
  onClick,
  children,
  className = "",
}: {
  title: string;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`icon-button ${className}`}
      title={title}
      aria-label={title}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
function TaskCard({
  todo,
  onOpen,
  onToggle,
  overlay = false,
  onImportance,
}: {
  todo: Todo;
  onOpen: (id: string) => void;
  onToggle: (todo: Todo) => void;
  overlay?: boolean;
  onImportance?: (todo:Todo,important:boolean)=>void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: todo.id, disabled: overlay });
  return (
    <article
      ref={setNodeRef}
      style={{
        ...taskColorStyle(todo.color),
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.25 : 1,
      }}
      data-task-id={todo.id}
      className={`task-card color-${todo.color || "green"} ${todo.done ? "completed" : ""} ${overlay ? "drag-overlay" : ""}`}
    >
      <button
        className={`task-check ${todo.done ? "checked" : ""}`}
        aria-label={`${todo.title} ${todo.done ? "wieder öffnen" : "erledigen"}`}
        onClick={() => onToggle(todo)}
      >
        {todo.done && <Check size={12} />}
      </button>
      <button
        className="task-content"
        {...attributes}
        {...listeners}
        onClick={() => onOpen(todo.id)}
      >
        <span className="task-title">
          <TaskPersonAvatar todo={todo} small />
          {todo.title}
        </span>
        {(todo.tags.length > 0 ||
          todo.time ||
          todo.duration ||
          todo.priority !== "none" ||
          todo.subtasks.length > 0) && (
          <span className="task-meta">
            {todo.tags.slice(0, 2).map((tag) => (
              <span key={tag} className={`tag tag-${tag.length % 4}`}>
                {tag}
              </span>
            ))}
            {todo.time && <span>{todo.time}</span>}
            {todo.duration && (
              <span className="duration">
                <Clock3 size={10} />
                {todo.duration}m
              </span>
            )}
            {todo.subtasks.length > 0 && (
              <span>
                {todo.subtasks.filter((s) => s.done).length}/
                {todo.subtasks.length}
              </span>
            )}
          </span>
        )}
        {todo.deadline && (
          <span
            className={`deadline ${todo.deadline < dateKey(new Date()) && !todo.done ? "overdue" : ""}`}
          >
            Fällig{" "}
            {parseDate(todo.deadline).toLocaleDateString("de-DE", {
              day: "numeric",
              month: "short",
            })}
          </span>
        )}
      </button>
      {onImportance && <TaskImportanceButtons onChange={(important)=>onImportance(todo,important)} />}
      <button
        className="drag-handle"
        aria-label={`${todo.title} verschieben`}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={13} />
      </button>
    </article>
  );
}
function TaskList({
  id,
  todos,
  onOpen,
  onToggle,
  children,
  onImportance,
}: {
  id: string;
  todos: Todo[];
  onOpen: (id: string) => void;
  onToggle: (todo: Todo) => void;
  children?: React.ReactNode;
  onImportance?: (todo:Todo,important:boolean)=>void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`task-list ${isOver ? "drop-active" : ""}`}
    >
      <SortableContext
        items={todos.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        {todos.map((todo) => (
          <TaskCard
            key={todo.id}
            todo={todo}
            onOpen={onOpen}
            onToggle={onToggle}
            onImportance={onImportance}
          />
        ))}
      </SortableContext>
      {children}
    </div>
  );
}
function MobileDay({
  day,
  active,
  onClick,
  children,
}: {
  day: string | null;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `tab:${day || "inbox"}` });
  return (
    <button
      ref={setNodeRef}
      className={active || isOver ? "active" : ""}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
export default function Planner({privateAccount=false}:{privateAccount?:boolean}) {
  const reminders=useAppointmentReminders();
  useEffect(() => {
    const embedded = window.parent !== window && new URLSearchParams(location.search).has("boardNotes");
    if (embedded) document.documentElement.classList.add("lifemap-notes-frame");
    const switchView = (event: KeyboardEvent) => {
      if (embedded || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey ||
        event.key.toLowerCase() !== "m" || !(event.target instanceof Element) ||
        event.target.closest("input,textarea,select,[contenteditable]") || document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      location.assign("/lifemap/board");
    };
    window.addEventListener("keydown", switchView);
    return () => {
      document.documentElement.classList.remove("lifemap-notes-frame");
      window.removeEventListener("keydown", switchView);
    };
  }, []);
  const shortcutHints = useShortcutPreferences();
  const [state, setState] = useState<AppState>(EMPTY),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const liveState=useRef(state);
  liveState.current=state;
  const [anchor, setAnchor] = useState(() => dateKey(new Date())),
    [mobileDay, setMobileDay] = useState(() => dateKey(new Date()));
  const [dayPanel, setDayPanel] = useState<string | null>(null),
    [pasteTarget, setPasteTarget] = useState<{
      day: string;
      time: string;
    } | null>(null);
  const clipboard = useRef<Todo | null>(null);
  const groupClipboard = useRef<Todo[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const selectionModeRef=useRef(selectionMode);
  selectionModeRef.current=selectionMode;
  const toggleAreaSelection=()=>{
    const enabled=!selectionModeRef.current;
    selectionModeRef.current=enabled;
    setSelectionMode(enabled);
    if(document.documentElement.classList.contains("lifemap-notes-frame"))
      window.parent.postMessage({type:"lifemap-selection-mode",enabled},location.origin);
  };
  useEffect(()=>{
    if(!document.documentElement.classList.contains("lifemap-notes-frame"))return;
    const sync=(event:MessageEvent)=>{
      if(event.origin===location.origin && event.source===window.parent &&
        event.data?.type==="lifemap-selection-mode" && typeof event.data.enabled==="boolean"){
        selectionModeRef.current=event.data.enabled;
        setSelectionMode(event.data.enabled);
      }
    };
    window.addEventListener("message",sync);
    return ()=>window.removeEventListener("message",sync);
  },[]);
  const [selectionMenu, setSelectionMenu] = useState<{ x:number; y:number; ids:string[]; appointment?:boolean } | null>(null);
  const selectionPanel=useAnchoredCalendarPanel(selectionMenu);
  useEffect(()=>{
    if(!selectionMenu)return;
    const dismiss=(event:PointerEvent)=>{
      if(event.target instanceof Node && !selectionPanel.current?.contains(event.target))setSelectionMenu(null);
    };
    const escape=(event:KeyboardEvent)=>{
      if(event.key!=="Escape")return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setSelectionMenu(null);
    };
    document.addEventListener("pointerdown",dismiss,true);
    window.addEventListener("keydown",escape,true);
    return ()=>{
      document.removeEventListener("pointerdown",dismiss,true);
      window.removeEventListener("keydown",escape,true);
    };
  },[selectionMenu,selectionPanel]);
  const [selectedTodoBar,setSelectedTodoBar]=useState<{left:number;top:number}|null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  type Change = {
    id: string;
    before: Todo | null;
    after: Todo | null;
    messages?: ChatMessage[];
  };
  const history = useRef<Change[][]>([]);
  const [historyCount, setHistoryCount] = useState(0);
  const [deleteSeries, setDeleteSeries] = useState<{todo:Todo;anchor:CalendarPointer|null} | null>(null);
  useEffect(() => {
    const uninstall = installHistory();
    const refresh = () => {
      void load();
    };
    const count = () => setHistoryCount(historySize());
    const error = (e: Event) =>
      handleError(new Error((e as CustomEvent).detail));
    window.addEventListener("raum-data-changed", refresh);
    window.addEventListener("raum-history-count", count);
    window.addEventListener("raum-history-error", error);
    return () => {
      uninstall();
      window.removeEventListener("raum-data-changed", refresh);
      window.removeEventListener("raum-history-count", count);
      window.removeEventListener("raum-history-error", error);
    };
  }, []);
  const remember = (
    before: Todo[],
    after: Todo[],
    deleted?: { id: string; messages: ChatMessage[] }[],
    lifeChange?: { before: unknown; after: unknown },
  ) => {
    const changes = [...new Set([...before, ...after].map((t) => t.id))]
      .map((id) => ({
        id,
        before: before.find((t) => t.id === id) || null,
        after: after.find((t) => t.id === id) || null,
        ...(deleted?.find((d) => d.id === id)
          ? { messages: deleted.find((d) => d.id === id)!.messages }
          : {}),
      }))
      .filter((c) => JSON.stringify(c.before) !== JSON.stringify(c.after));
    if (changes.length) {
      const apply = async (redo: boolean) => {
        const result = await api("/api/todos", {
          action: "undo",
          changes: redo
            ? changes.map((c) => ({ ...c, before: c.after, after: c.before }))
            : changes,
          lifeChange: lifeChange
            ? redo
              ? { before: lifeChange.after, after: lifeChange.before }
              : lifeChange
            : undefined,
        });
        setState((s) => ({ ...s, todos: result.todos }));
        setSelected(null);
      };
      record({ undo: () => apply(false), redo: () => apply(true) });
      history.current.push(changes);
      if (history.current.length > 50) history.current.shift();
      setHistoryCount(historySize());
    }
  };
  const undoLast = async () => {
    await travel();
  };
  const [datePreview, setDatePreview] = useState<string | null>(null);
  const datePreviewHover=usePreviewHover(()=>{if(!selectionModeRef.current)setDatePreview(null);});
  const datePreviewScroll = usePeriodPreviewScroll(direction=>setDatePreview(current=>{
    if(!current)return null;
    const [period,day]=current.split(":");
    if(period!=="month" && period!=="year")return current;
    return `${period}:${stepCalendarPeriod(day,period,direction)}`;
  }));
  const [zones,setZones]=useState<CalendarZone[]>([]);
  const [zoneMode,setZoneMode]=useState(false);
  const [zoneEdit,setZoneEdit]=useState<CalendarZone|null>(null);
  useEffect(()=>{
    const refresh=()=>void api("/api/zones").then(setZones).catch(()=>setToast({text:"Kalenderzonen konnten nicht geladen werden."}));
    refresh();
    window.addEventListener("raum-data-changed",refresh);
    return ()=>window.removeEventListener("raum-data-changed",refresh);
  },[]);
  const [calendarEventEdit,setCalendarEventEdit]=useState<CalendarEvent|null>(null);
  const calendarTimeZone=Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const [calendarDeleteOnly,setCalendarDeleteOnly]=useState(false);
  const [calendarScheduleDraft,setCalendarScheduleDraft]=useState<{id:string;schedule:EventSchedule}|null>(null);
  const [hiddenCalendars,setHiddenCalendars]=useState<string[]>([]);
  useEffect(()=>{try{const stored=JSON.parse(localStorage.getItem("lifemap-hidden-calendars")||"[]");if(Array.isArray(stored))setHiddenCalendars(stored.filter((id)=>typeof id==="string"));}catch{}},[]);
  function toggleCalendar(id:string){
    let before=hiddenCalendars;
    try{
      const stored=JSON.parse(localStorage.getItem("lifemap-hidden-calendars") || "[]");
      if(Array.isArray(stored))before=stored.filter((key)=>typeof key==="string");
    }catch{}
    const after=before.includes(id)?before.filter((key)=>key!==id):[...before,id];
    const apply=async(next:string[])=>{localStorage.setItem("lifemap-hidden-calendars",JSON.stringify(next));setHiddenCalendars(next);};
    void apply(after);
    record({undo:()=>apply(before),redo:()=>apply(after)});
  }
  const [overview, setOverview] = useState<"day" | "month" | "week" | "year" | null>(
    null,
  );
  const [planning, setPlanning] = useState(false),
    [planningInput, setPlanningInput] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null),
    [query, setQuery] = useState("");
  const [settings, setSettings] = useState(false),
    [newOpen, setNewOpen] = useState(false),
    [dark, setDark] = useState(false);
  const [storageOpen, setStorageOpen] = useState(false);
  const plannerNotePeriod:TaskPeriod=overview==="day"?"day":overview==="month" || overview==="year"?"month":"week";
  const [notebookHome, setNotebookHome] = useState(()=>notebookPeriodKey("week",anchor));
  const lastNotebookAnchor=useRef(anchor);
  const [notebookReady, setNotebookReady] = useState(false);
  const [notebookMap,setNotebookMap]=useState<string|null>(null);
  const [notebookLayouts,setNotebookLayouts] = useState<Record<string,NotebookLayout>>({});
  const [sharedWeeklyLayout,setSharedWeeklyLayout]=useState<NotebookLayout>();
  const [notebookTemplates,setNotebookTemplates] = useState<NotebookTemplate[]>([]);
  const [columnSettings,setColumnSettings] = useState<NotebookColumn|null>(null);
  const [notebookSettings,setNotebookSettings] = useState<string|null>(null);
  const [noteTabs,setNoteTabs]=useState<string[]>([]);
  const selectedNotes=selectedIds.filter(id=>id.startsWith("note-tab:")).map(id=>id.slice(9));
  const [activeNote,setActiveNote]=useState<string|null>(null);
  const [freshNote,setFreshNote]=useState<string|null>(null);
  const [journalDate,setJournalDate]=useState<string|null>(null);
  const [journalStartsInMood,setJournalStartsInMood]=useState(false);
  const [openJournalHeft,setOpenJournalHeft]=useState<string|null>(null);
  useEffect(()=>{if(!journalDate){setJournalStartsInMood(false);setOpenJournalHeft(null);}},[journalDate]);
  const [notebookJournalDate,setNotebookJournalDate]=useState<string|null>(null);
  useEffect(()=>{
    const url=new URL(location.href);
    if(url.searchParams.get("journal")!=="1")return;
    setJournalDate(dateKey(new Date()));
    url.searchParams.delete("journal");
    window.history.replaceState(window.history.state,"",url);
  },[]);
  useEffect(()=>{
    const openJournal=(event:KeyboardEvent)=>{
      if(event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey ||
        event.key.toLowerCase()!=="t" || !(event.target instanceof Element) ||
        event.target.closest("input,textarea,select,[contenteditable]"))return;
      event.preventDefault();
      event.stopPropagation();
      setJournalDate(current=>current ? null : anchor);
    };
    window.addEventListener("keydown",openJournal,true);
    return ()=>window.removeEventListener("keydown",openJournal,true);
  },[anchor]);
  const [moodView,setMoodView]=useState(false);
  const [notebookRowColumn,setNotebookRowColumn]=useState<string|null>(null);
  const lastNotebookColumn=useRef<Record<string,string>>({});
  const notebookSwipeAt=useRef(0);
  const {notebookMoods,notebookLessons}=useMemo(()=>{
    const notebookMoods:Record<string,NotebookMood>={};
    const notebookLessons:NotebookLesson[]=[];
    for(const [key,content] of Object.entries(state.dayNotes)){
      if(key.startsWith("journal-") || key.startsWith("note-folder:"))continue;
      for(const line of readNoteLines(content)){
        if(line.mood)notebookMoods[line.mood.date]=line.mood;
        if(line.lesson)notebookLessons.push(line.lesson);
      }
    }
    for(const [key,content] of Object.entries(state.dayNotes)){
      if(!key.startsWith("journal-mood:"))continue;
      const date=key.slice("journal-mood:".length);
      const mood=readJournalMood(date,content);
      if(mood)notebookMoods[date]=mood;
      else delete notebookMoods[date];
    }
    notebookLessons.sort((a,b)=>b.date.localeCompare(a.date));
    return {notebookMoods,notebookLessons};
  },[state.dayNotes]);
  useEffect(() => {
    const storedHome=localStorage.getItem("lifemap-notebook-home");
    const home=notebookPeriodKey("week",anchor);
    const fresh=!storedHome && !localStorage.getItem("lifemap-notebook-session");
    const session=fresh ? initialNotebookSession(home) : readNotebookSession();
    const savedTabs=session.orderedTabs ? session.tabs : [home,...session.tabs];
    let restored=savedTabs.reduce((tabs,key)=>replaceNotebookPeriod(tabs,key),[] as string[]);
    if(session.active && session.tabs.includes(session.active))restored=replaceNotebookPeriod(restored,session.active);
    restored=replaceNotebookPeriod(restored,home);
    setNoteTabs(restored);
    setActiveNote(session.active && notebookPeriodOf(session.active)==="week"?home:session.active);
    setNotebookLayouts(session.layouts);
    setNotebookHome(home);
    try {
      const map=localStorage.getItem("notebook-active-map");
      const maps=JSON.parse(localStorage.getItem("notebook-lifemaps") || "[]") as {id:string}[];
      setNotebookMap(map && maps.some(item=>item.id===map)?map:null);
    } catch {}
    try {
      const stored=JSON.parse(localStorage.getItem("lifemap-weekly-notebook-layout") || "null");
      if(stored && Array.isArray(stored.columns))setSharedWeeklyLayout(stored);
    } catch {}
    try {setNotebookTemplates(JSON.parse(localStorage.getItem("lifemap-notebook-templates") || "[]"));} catch {}
    setNotebookReady(true);
  }, []);
  useEffect(()=>{
    if(!notebookReady || anchor===lastNotebookAnchor.current)return;
    const previous=lastNotebookAnchor.current;
    lastNotebookAnchor.current=anchor;
    const follow=(key:string)=>{
      const period=notebookPeriodOf(key);
      return period && notebookPeriodKey(period,previous)!==notebookPeriodKey(period,anchor)
        ? notebookPeriodKey(period,anchor):key;
    };
    setNoteTabs(tabs=>tabs.map(follow));
    setNotebookHome(follow);
    setActiveNote(key=>key && follow(key));
    setSelectedIds(ids=>ids.filter(id=>!id.startsWith("note-tab:")));
  },[anchor,notebookReady]);
  useEffect(() => {
    if(notebookReady)localStorage.setItem("lifemap-notebook-home",notebookHome);
    if (notebookReady) localStorage.setItem("lifemap-notebook-session", JSON.stringify({
      orderedTabs:true, tabs: noteTabs, active: activeNote, layouts: notebookLayouts,
    }));
  }, [notebookReady, noteTabs, activeNote, notebookLayouts, notebookHome]);
  useEffect(()=>{
    if(notebookReady)localStorage.setItem("lifemap-notebook-templates",JSON.stringify(notebookTemplates));
  },[notebookReady,notebookTemplates]);
  useEffect(()=>{
    if(!notebookReady)return;
    if(sharedWeeklyLayout)localStorage.setItem("lifemap-weekly-notebook-layout",JSON.stringify(sharedWeeklyLayout));
    else localStorage.removeItem("lifemap-weekly-notebook-layout");
  },[notebookReady,sharedWeeklyLayout]);
  useEffect(()=>{
    if(!notebookReady)return;
    if(notebookMap)localStorage.setItem("notebook-active-map",notebookMap);
    else localStorage.removeItem("notebook-active-map");
  },[notebookReady,notebookMap]);
  const availableTabs = noteTabs;
  const plannerNoteKey = activeNote && availableTabs.includes(activeNote) ? activeNote : notebookHome;
  const visibleNoteTabs = [...new Set([...availableTabs,notebookHome])];
  const currentNotebookLayout = weeklyNotebookLayout(plannerNoteKey,notebookLayouts[plannerNoteKey],sharedWeeklyLayout);
  const activeNotebookPeriod = notebookPeriodOf(plannerNoteKey);
  const automaticWeek = activeNotebookPeriod==="week";
  const notebookWeekDay=(index:number)=>dateKey(addDays(parseDate(plannerNoteKey.slice(5)),index));
  const emitNotebookChange=(keys:string[],kind:"heading"|"row"|"mood"|"lesson",value:string|NotebookMood|NotebookLesson)=>
    window.dispatchEvent(new CustomEvent("lifemap-notebook-change",{detail:{keys,kind,value}}));
  const saveJournalNote=async(key:string,content:string)=>{
    await api("/api/notes",{date:key,content});
    setState(current=>({...current,dayNotes:{...current.dayNotes,[key]:content}}));
  };
  function changeNotebookLayout(key:string, next:NotebookLayout, shared=true) {
    const previous = notebookLayouts[key];
    const previousShared=sharedWeeklyLayout;
    const persistShared=shared && key.startsWith("week:");
    const apply = async (layout:NotebookLayout|undefined,defaults:NotebookLayout|undefined) => {
      setNotebookLayouts(current=>{
        const updated={...current};
        if(layout)updated[key]=layout;
        else delete updated[key];
        return updated;
      });
      if(persistShared)setSharedWeeklyLayout(defaults);
    };
    const updated=persistShared ? updateWeeklyNotebookLayout(weeklyNotebookLayout(key,previous,previousShared),next) : next;
    const nextShared={...updated,title:undefined,weeklyColumnIds:undefined};
    void apply(updated,nextShared);
    record({undo:()=>apply(previous,previousShared), redo:()=>apply(updated,nextShared)});
  }
  const openNote=(key:string)=>{
    setNotebookMap(null);
    if(notebookPeriodOf(key)==="week")setNotebookHome(key);
    setNoteTabs(current=>replaceNotebookPeriod(current,key));
    setActiveNote(key);
    setFreshNote(null);
  };
  const openPeriodNote=(key:string)=>{
    openNote(key);
    setNotesPosition("open");
  };
  function renderJournal(date:string,embedded=false){
    return <NotebookJournal key={!embedded && journalStartsInMood?"moods":"journal"} date={date} embedded={embedded} notes={state.dayNotes}
      initialHeft={embedded?undefined:openJournalHeft}
      onOpenHeft={embedded?(id)=>{
        setOpenJournalHeft(id);setJournalStartsInMood(false);setJournalDate(date);
      }:undefined}
      startInMood={!embedded && journalStartsInMood} calendarMoods={moodView}
      onToggleCalendarMoods={()=>setMoodView(current=>!current)}
      moods={notebookMoods} lessons={notebookLessons} preferences={notePreferences}
      todos={calendarTodos} events={calendarEvents} connections={state.connections}
      onDate={embedded?setNotebookJournalDate:setJournalDate}
      onCalendarPeriod={(day,view)=>{
        setAnchor(day);setMobileDay(day);setDatePreview(null);setOverview(view==="week"?null:view);
      }} onClose={()=>setJournalDate(null)}
      registerSelection={registerNoteSelection}
      onSave={saveJournalNote}/>;
  }
  const closeNote=(key:string)=>{
    if(key===plannerNoteKey)setActiveNote(null);
    setNoteTabs((current)=>current.filter((item)=>item!==key));
  };
  const [storagePinned, setStoragePinned] = useState(false);
  const closeStorage = () => {
    setStoragePinned(false);
    setStorageOpen(false);
  };
  const toggleStorage = () => {
    if (storageOpen && storagePinned) closeStorage();
    else {
      setStoragePinned(true);
      setStorageOpen(true);
    }
  };
  const areaSelection = useAreaSelection(selectionMode, selectedIds, (ids, keepMode) => {
    setSelectedIds(ids);
    setPicked(ids[0] || null);
    if(!keepMode)setSelectionMode(false);
  });
  const [editGroup, setEditGroup] = useState<string[]>([]);
  const [accent, setAccent] = useState("green");
  const backView = useViewHistory(
    {
      anchor,
      mobileDay,
      overview,
      dayPanel,
      selected,
      planning,
      settings,
      newOpen,
      storageOpen,
      storagePinned,
    },
    (view) => {
      setAnchor(view.anchor);
      setMobileDay(view.mobileDay);
      setOverview(view.overview);
      setDayPanel(view.dayPanel);
      setSelected(
        view.selected && state.todos.some((t) => t.id === view.selected)
          ? view.selected
          : null,
      );
      setPlanning(view.planning);
      setSettings(view.settings);
      setNewOpen(view.newOpen);
      setStorageOpen(view.storageOpen);
      setStoragePinned(view.storagePinned);
      setPicked(null);
      setSelectedIds([]);
      setSelectionMode(false);
    },
    true,
    (before, after) => {
      const keys = [
        "dayPanel",
        "selected",
        "planning",
        "settings",
        "newOpen",
        "storageOpen",
      ] as const;
      return (
        before.anchor === after.anchor &&
        before.overview === after.overview &&
        keys.some((key) => Boolean(before[key]) && !after[key]) &&
        !keys.some((key) => !before[key] && Boolean(after[key]))
      );
    },
  );
  useEffect(() => {
    const back = (event: Event) => {
      if (event.defaultPrevented) return;
      if (zoneMode) {
        setZoneMode(false);
        event.preventDefault();
      } else if (selectionMode || selectedIds.length || picked) {
        setSelectionMode(false);
        setSelectedIds([]);
        setPicked(null);
        event.preventDefault();
      } else if (query) {
        setQuery("");
        event.preventDefault();
      } else if (storageOpen) {
        closeStorage();
        event.preventDefault();
      } else if (goBackView()) event.preventDefault();
    };
    window.addEventListener("raum-view-back", back);
    return () => window.removeEventListener("raum-view-back", back);
  }, [
    backView,
    zoneMode,
    selectionMode,
    selectedIds,
    picked,
    query,
    storageOpen,
    storagePinned,
  ]);
  const navigationAnchor = useRef(anchor);
  navigationAnchor.current = anchor;
  const [newSlot, setNewSlot] = useState<{
    day: string;
    time: string;
    duration?: number;
    days?: string[];
    drawn?: boolean;
    preview?:PendingCreation;
    pointer?:CalendarPointer;
    category?: { id: string; color: TaskColor; suggestions: string[] };
  } | null>(null);
  const [detailPointer, setDetailPointer] = useState<{id:string;point:CalendarPointer} | null>(null);
  const [dragged, setDragged] = useState<Todo | null>(null),
    [toast, setToast] = useState<{
      text: string;
      undo?: () => Promise<void>;
      detail?: string;
    } | null>(null),
    [busy, setBusy] = useState(false);
  const [timedDrag,setTimedDrag]=useState(false);
  const [calendarDragPreview,setCalendarDragPreview]=useState<HTMLElement|null>(null);
  const [calendarDragSlot,setCalendarDragSlot]=useState<{day:string;time:string}|null>(null);
  const [draggedImported,setDraggedImported]=useState<CalendarEvent|null>(null);
  const dragLane=useRef<string|null>(null);
  useDialog(
    Boolean(selected || settings || newOpen || planning || dayPanel || zoneEdit),
    selected ||
      dayPanel ||
      (zoneEdit ? `zone:${zoneEdit.id}` : planning ? "planning" : newOpen ? "new" : settings ? "settings" : ""),
  );
  const notesBeforeCreation = useRef(false);
  const notesClickCandidate = useRef(false);
  const [notesPosition, setNotesPosition] = useState<"below" | "open" | "closing">("below");
  const [notesShortcutRaised,setNotesShortcutRaised]=useState(false);
  useEffect(() => {
    if (!document.documentElement.classList.contains("lifemap-notes-frame")) return;
    setNotesPosition("open");
    const panel = document.querySelector<HTMLElement>(".calendar-bottom-notes");
    if (!panel) return;
    const report = () => window.parent.postMessage({
      type: "lifemap-notepad-height", height: panel.scrollHeight,
    }, location.origin);
    const observer = new ResizeObserver(report);
    observer.observe(panel);
    report();
    return () => observer.disconnect();
  }, []);
  const visibleNotesPosition = newOpen && !notesShortcutRaised && notesPosition==="open" ? "below" : notesPosition;
  useEffect(()=>{
    if(notesPosition!=="closing")return;
    const fallback=window.setTimeout(()=>setNotesPosition(current=>current==="closing"?"below":current),240);
    return ()=>window.clearTimeout(fallback);
  },[notesPosition]);
  const wasCreating=useRef(false);
  useEffect(()=>{if(wasCreating.current&&!newOpen&&notesBeforeCreation.current){setNotesPosition("open");notesBeforeCreation.current=false;}wasCreating.current=newOpen;},[newOpen]);
  useEffect(() => {
    function saveNotebook(event:KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "s") return;
      if (visibleNotesPosition !== "open" && !notesPanelRef.current?.contains(document.activeElement)) return;
      if ((event.target as Element | null)?.closest?.('[role="dialog"]')) return;
      if (notesPanelRef.current?.querySelector(".notebook-map-frame")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const saves:Promise<boolean>[] = [];
      document.dispatchEvent(new CustomEvent("lifemap-save-notebook", {detail:saves}));
      void Promise.all(saves).then(results => {
        if (results.length && results.every(Boolean)) setToast({text:"Notiz gespeichert"});
      });
    }
    document.addEventListener("keydown", saveNotebook, true);
    return () => document.removeEventListener("keydown", saveNotebook, true);
  }, [visibleNotesPosition]);
  const [notePreferences,setNotePreferences]=useState(defaultNotePreferences);
  const [noteSettingsOpen,setNoteSettingsOpen]=useState(false);
  const [noteToday,setNoteToday]=useState(()=>dateKey(new Date()));
  const [archivedReviews,setArchivedReviews]=useState<string[]>([]);
  useEffect(()=>{
    let live=true;
    const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
    void api("/api/weekly-review?"+new URLSearchParams({zone}))
      .then(result=>{if(live)setArchivedReviews(result.archived);}).catch(()=>{});
    return ()=>{live=false;};
  },[noteToday]);
  const reviewWeek = automaticWeek ? plannerNoteKey.slice(5) : "";
  const weeklyReviewAvailable = reviewWeek && isCompletedReviewWeek(reviewWeek,noteToday) &&
    (reviewWeek >= recentReviewCutoff(noteToday) || archivedReviews.includes(reviewWeek));
  const previousToday=useRef(noteToday);
  useEffect(()=>{
    const previous=previousToday.current;
    previousToday.current=noteToday;
    if(previous!==noteToday && anchor===previous){
      setAnchor(noteToday);
      setMobileDay(noteToday);
    }
  },[noteToday,anchor]);
  useEffect(()=>{
    try{
      const saved=JSON.parse(localStorage.getItem("lifemap-note-preferences") || "null") as NotePreferences|null;
      if(saved){
        const columns=notePeriods.filter((period)=>saved.columns?.includes(period));
        setNotePreferences({
          height:Number.isInteger(saved.height) && saved.height>=8 && saved.height<=19?saved.height:14,
          font:Object.hasOwn(noteFonts,saved.font)?saved.font:"system",
          size:[12,14,16,18,20,24].includes(saved.size)?saved.size:14,
          columns:columns.length?columns:[...notePeriods],
        });
      }
    }catch{}
    const tick=()=>setNoteToday(dateKey(new Date()));
    const timer=window.setInterval(tick,30000);
    window.addEventListener("focus",tick);
    return ()=>{window.clearInterval(timer);window.removeEventListener("focus",tick);};
  },[]);
  const saveNotePreferences=(next:NotePreferences)=>{
    const before=notePreferences;
    const apply=async(value:NotePreferences)=>{
      localStorage.setItem("lifemap-note-preferences",JSON.stringify(value));
      setNotePreferences(value);
    };
    void apply(next);
    if(JSON.stringify(before)!==JSON.stringify(next))record({undo:()=>apply(before),redo:()=>apply(next)});
    setNoteSettingsOpen(false);
  };
  const workspaceRef=useRef<HTMLDivElement>(null);
  const notesPanelRef=useRef<HTMLElement>(null);
  const notesFlowRef=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const panel=notesPanelRef.current;
    const main=panel?.closest("main");
    if(!panel || !main || visibleNotesPosition!=="below")return;
    const calendar=main.querySelector<HTMLElement>(".timeline-scroll,.calendar-overview-large");
    const marker=notesFlowRef.current;
    const tabs=panel.querySelector<HTMLElement>(".notebook-tabs");
    if(!calendar || !marker || !tabs)return;
    const fit=()=>{
      const rect=panel.getBoundingClientRect();
      const rail=Math.ceil(tabs.getBoundingClientRect().bottom-rect.top+4);
      panel.style.setProperty("--note-panel-height",`${Math.ceil(rect.height)}px`);
      panel.style.setProperty("--note-rail-height",`${rail}px`);
      const viewportTop=main.getBoundingClientRect().top+main.clientTop;
      const gap=parseFloat(getComputedStyle(main).rowGap)||0;
      const margin=parseFloat(getComputedStyle(panel).marginTop)||0;
      const overhead=marker.getBoundingClientRect().top-viewportTop+main.scrollTop-calendar.getBoundingClientRect().height+gap+margin+rail;
      main.style.setProperty("--calendar-before-notes",`${Math.max(180,Math.floor(main.clientHeight-overhead))}px`);
    };
    fit();
    const observer=new ResizeObserver(fit);
    for(const item of [main,panel,tabs,main.querySelector(".planner-toolbar")]){
      if(item)observer.observe(item);
    }
    return ()=>observer.disconnect();
  },[overview,visibleNotesPosition,loading,currentNotebookLayout.kind]);
  useEffect(()=>{
    const workspace=workspaceRef.current, panel=notesPanelRef.current;
    if(!workspace || !panel || visibleNotesPosition==="below")return;
    if(visibleNotesPosition==="open" && !document.documentElement.classList.contains("lifemap-notes-frame") && !panel.contains(document.activeElement))panel.focus({preventScroll:true});
    const setLimit=()=>{
      const timeline=workspace.querySelector<HTMLElement>(".timeline-scroll");
      const hour=String(notePreferences.height).padStart(2,"0")+":00";
      const slot=[...workspace.querySelectorAll<HTMLElement>(`.time-slot[aria-label*="um ${hour}"]`)].find((item)=>item.offsetWidth);
      const top=timeline?.getBoundingClientRect().top ?? 0;
      const line=slot?.getBoundingClientRect().top;
      const edge=line!==undefined && line>=top+65 ? line : Math.max(top+100,window.innerHeight*.42);
      workspace.style.setProperty("--note-overlay-max",`${Math.max(140,Math.min(window.innerHeight*.72,window.innerHeight-edge))}px`);
    };
    const measure=()=>workspace.style.setProperty("--calendar-note-clearance",`${panel.offsetHeight+12}px`);
    setLimit();measure();
    const observer=new ResizeObserver(measure);
    observer.observe(panel);
    window.addEventListener("resize",setLimit);
    return ()=>{observer.disconnect();window.removeEventListener("resize",setLimit);
      workspace.style.removeProperty("--calendar-note-clearance");workspace.style.removeProperty("--note-overlay-max");};
  },[visibleNotesPosition,notePreferences.height]);
  const noteStore = useRef<((tasks:Todo[])=>Promise<void>)|null>(null);
  const noteLegacyDelete = useRef(new Map<string,(ids:string[])=>Promise<{before:string;after:string}>>());
  const checklistSources=useRef(new Map<string,NotebookChecklistSource>());
  const checklistMovePending=useRef(false);
  const moveChecklist=async(ids:string[],target:ChecklistDrop)=>{
    if(checklistMovePending.current)return;
    checklistMovePending.current=true;
    try{
      const sources=new Map<string,NotebookChecklistSource>();
      for(const editor of notesPanelRef.current?.querySelectorAll<HTMLElement>("[data-checklist-destination]") ?? []){
        const key=editor.dataset.checklistDestination!;
        const source=checklistSources.current.get(key);
        if(source && (key===target.key || ids.some(id=>id.startsWith("note-checkbox:"+key+":"))))sources.set(key,source);
      }
      const saved=await Promise.all([...sources.values()].map(source=>source.flush()));
      if(saved.some(value=>!value))throw new Error("Die Notizen konnten nicht gespeichert werden.");
      const result=moveNotebookChecklist(sources,ids,target);
      if(!result?.changes.length)return;
      const apply=async(changes:typeof result.changes)=>{
        await api("/api/notes",{changes});
        setState(current=>({...current,dayNotes:{...current.dayNotes,...Object.fromEntries(changes.map(item=>[item.date,item.content]))}}));
      };
      await apply(result.changes);
      setSelectedIds(result.ids);
      record({
        undo:async()=>{
          await apply(result.changes.map(({date,before,content})=>({date,before:content,content:before})));
          setSelectedIds(ids);
        },
        redo:async()=>{await apply(result.changes);setSelectedIds(result.ids);},
      });
    }catch(error){handleError(error);}
    finally{checklistMovePending.current=false;}
  };
  const registerNoteSelection:RegisterNotebookSelection=(key,remove)=>{
    if(remove)noteLegacyDelete.current.set(key,remove);else noteLegacyDelete.current.delete(key);
  };
  const [calendarSettingsId,setCalendarSettingsId]=useState<string|null>(null);
  const [nativeCalendar,setNativeCalendar]=useState<NativeCalendarConfig>(nativeCalendarDefaults);
  const refreshNative=useCallback(async()=>setNativeCalendar(await api("/api/calendar-edit?id=lifemap")),[]);
  useEffect(()=>{
    const refresh=()=>void refreshNative().catch(()=>{});
    refresh();window.addEventListener("raum-data-changed",refresh);
    return ()=>window.removeEventListener("raum-data-changed",refresh);
  },[refreshNative]);
  const calendarSettings=calendarSettingsId==="lifemap"?nativeCalendar:state.connections.find((item)=>item.id===calendarSettingsId);
  useDialog(!!calendarSettings,calendarSettingsId || "");
  const toggleNotes = (shortcut=false) => {
    setPasteTarget(null);
    if(notesPosition==="open"||newOpen){notesBeforeCreation.current=false;notesClickCandidate.current=false;}
    if(visibleNotesPosition==="open")setNotesPosition("closing");
    else {
      setNotesShortcutRaised(shortcut && (newOpen || !!document.querySelector('[aria-modal="true"],.journal-layer')));
      setNotesPosition("open");
    }
  };
  useEffect(()=>{
    if(notesPosition==="below")setNotesShortcutRaised(false);
  },[notesPosition]);
  useEffect(()=>{
    const notesKey=(event:KeyboardEvent)=>{
      if(!isNotepadShortcut(event))return;
      event.preventDefault();event.stopImmediatePropagation();
      if(event.repeat)return;
      if(document.documentElement.classList.contains("lifemap-notes-frame"))
        window.parent.postMessage("lifemap-close-notes",location.origin);
      else toggleNotes(true);
    };
    window.addEventListener("keydown",notesKey,true);
    return ()=>window.removeEventListener("keydown",notesKey,true);
  },[visibleNotesPosition,notesPosition,newOpen]);
  const toggleZones = () => {
    if (!zoneMode && (overview==="month" || overview==="year")) {
      setOverview(null);
      setDatePreview(null);
    }
    setSelectionMode(false);
    setZoneMode((current)=>!current);
  };
  const searchRef = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const taskWriteVersion = useRef(0);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const load = useCallback(async () => {
    try {
      setState(await api("/api/state"));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
    const stored = localStorage.getItem("raum-theme");
    setDark(
      stored
        ? stored === "dark"
        : window.matchMedia("(prefers-color-scheme: dark)").matches,
    );
    const accentValue = localStorage.getItem("raum-accent") || "green";
    setAccent(accentValue);
    document.documentElement.dataset.accent = accentValue;
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, [load]);
  useEffect(() => {
    // Refresh imported data while keeping editors and in-flight local mutations intact.
    let active = true;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const version = taskWriteVersion.current;
        const snapshot=liveState.current;
        const data = await api("/api/state");
        if (active)
          setState((prev) => ({
            ...prev,
            events: prev.events===snapshot.events?data.events:prev.events,
            connections: data.connections,
            dayNotes:prev.dayNotes===snapshot.dayNotes?data.dayNotes:prev.dayNotes,
            ...(!busy &&
            !selected &&
            !newOpen &&
            !lock.current &&
            version === taskWriteVersion.current
              ? { todos: data.todos }
              : {}),
          }));
      } catch {}
    };
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [busy, selected, newOpen]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("raum-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(null), 15000);
    return () => clearTimeout(timeout);
  }, [toast]);
  const today = () => {
    const key = dateKey(new Date());
    setAnchor(key);
    setMobileDay(key);
  };
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented) return;
      const input = (e.target as HTMLElement).closest(
        "input,textarea,select,[contenteditable]",
      );
      const neutral =
        !input &&
        !document.querySelector('[role="dialog"], [role="menu"]') &&
        !selected &&
        !newOpen &&
        !planning &&
        !settings &&
        !dayPanel &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey;
      if (
        !input && !(e.target as HTMLElement).closest("[data-type-title]") &&
        e.key.toLowerCase() === "a" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.repeat
      ) {
        e.preventDefault();
        toggleAreaSelection();
        return;
      }
      if (
        !input &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        (calendarEventEdit || selectedIds.length > 1 || selectedIds.some((id)=>/^(note-checkbox|note-tab|category-tab):/.test(id)) || state.events.some((event) => selectedIds.includes(event.id))) &&
        ["Delete", "Backspace"].includes(e.key)
      ) {
        e.preventDefault();
        if (!calendarDeleteOnly) void deleteGroup(calendarEventEdit ? [calendarEventEdit.id] : selectedIds).catch(handleError);
        return;
      }
      if (neutral && e.key.toLowerCase()==="z" && !e.repeat) {
        e.preventDefault();
        toggleZones();
        return;
      }
      if (
        !input &&
        !selected &&
        !newOpen &&
        !planning &&
        !settings &&
        !dayPanel &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        if (e.key === "Escape") {
          setSelectionMode(false);
          setSelectedIds([]);
          setPicked(null);
        }
        if (picked && (e.key==="ArrowUp" || e.key==="ArrowDown" ||
          (selectionMode && (e.key==="ArrowLeft" || e.key==="ArrowRight")))) {
          e.preventDefault();
          navigateTask(picked, e.key);
          return;
        }
      }
      if (
        !input &&
        !planning &&
        !settings &&
        !newOpen &&
        !dayPanel &&
        (e.metaKey || e.ctrlKey)
      ) {
        if (e.key.toLowerCase() === "z" && !e.shiftKey) {
          e.preventDefault();
          void undoLast();
          return;
        }
      }
      if (
        !input &&
        !selected &&
        !newOpen &&
        !planning &&
        !settings &&
        picked &&
        taskColorForKey(e.key) &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        e.preventDefault();
        const color = taskColorForKey(e.key)!;
        const targets = selectedIds.length
          ? state.todos.filter((t) => selectedIds.includes(t.id))
          : state.todos.filter((t) => t.id === picked);
        if (targets.length)
          void batchUpdate(targets.map((t) => ({ ...t, color }))).catch(
            handleError,
          );
        return;
      }
      if (dayPanel) return;
      if (
        !selected &&
        !planning &&
        !settings &&
        !newOpen &&
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (
        !input &&
        !selected &&
        !planning &&
        !settings &&
        !newOpen &&
        picked &&
        ["Backspace", "Delete"].includes(e.key)
      ) {
        e.preventDefault();
        const t = state.todos.find((t) => t.id === picked);
        if (t) void remove(t);
        setPicked(null);
        return;
      }
      if (e.key === "Escape" && !selected) {
        setSettings(false);
        setNewOpen(false);
        setQuery("");
      }
      if (planning) {
        if (e.key === "Escape") setPlanning(false);
        return;
      }
      if (input || e.metaKey || e.ctrlKey || e.altKey || selected || settings)
        return;
      if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        setNewSlot(null);
        setNewOpen(true);
      }
      if (e.key.toLowerCase() === "t") today();
    }
    const editable = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      Boolean(target.closest("input,textarea,select,[contenteditable]"));
    const copy = (e: ClipboardEvent) => {
      if (editable(e.target) || planning || settings || newOpen || !e.clipboardData) return;
      const noteLines=selectedIds.flatMap(id=>{
        const match=/^note-checkbox:(.+):(\d+)$/.exec(id);
        if(!match)return [];
        const [,key,index]=match;
        const draft=localStorage.getItem("lifemap-notebook-draft:"+key);
        if(key.startsWith("journal-mood:")){
          const entry=readJournalMoodEntry(key.slice("journal-mood:".length),
            localStorage.getItem("lifemap-journal-mood-draft:"+key.slice("journal-mood:".length)) ?? state.dayNotes[key] ?? "");
          const i=Number(index);
          const point=i<100 ? entry?.points?.pro[i] : entry?.points?.contra[i-100];
          const text=i===200 ? entry?.reason : i===201 ? entry?.conclusion : point===undefined ? "" : moodPointText(point);
          return text ? [{text,box:false}] : [];
        }
        const source=checklistSources.current.get(key);
        const line=readNoteLines(source?.getText() ?? draft ?? state.dayNotes[key] ?? "")[Number(index)];
        const box=!!line?.box || !!document.querySelector(`[data-notebook-todo][data-task-id="${window.CSS.escape(id)}"]`);
        return line && !line.taskId && (box || line.text || line.picture || line.heading || line.lesson?.text)
          ? [line.lesson ? {text:line.lesson.text,box:false} : {...line,box}] : [];
      });
      if(noteLines.length === selectedIds.length && noteLines.length) {
        e.preventDefault();
        copyNotebookLines(e.clipboardData,noteLines);
        if(e.type==="cut")void deleteGroup().catch(handleError);
        else setToast({text:noteLines.length===1?"Zeile kopiert":`${noteLines.length} Zeilen kopiert`});
        return;
      }
      if(e.type==="cut")return;
      if (selectedIds.length > 1) {
        const tasks=state.todos.filter(t=>selectedIds.includes(t.id));
        if(!tasks.length)return;
        e.preventDefault();
        groupClipboard.current = tasks;
        e.clipboardData.setData("text/plain", "RAUM_TASKS:" + JSON.stringify(tasks));
        setToast({ text: `${tasks.length} Termine kopiert` });
        return;
      }
      const todo = state.todos.find((t) => t.id === (selected || picked));
      if (!todo || !e.clipboardData) return;
      e.preventDefault();
      clipboard.current = structuredClone(todo);
      e.clipboardData.setData(
        "text/plain",
        "RAUM_TASK:" + JSON.stringify(todo),
      );
      setToast({ text: "Block kopiert" });
    };
    const paste = (e: ClipboardEvent) => {
      const groupText = e.clipboardData?.getData("text/plain") || "";
      const blockPaste =
        groupText.startsWith("RAUM_TASKS:") ||
        groupText.startsWith("RAUM_TASK:");
      if (
        planning ||
        settings ||
        ((editable(e.target) || newOpen) && !(newOpen && newSlot && blockPaste))
      )
        return;
      if (groupText.startsWith("RAUM_TASKS:")) {
        try {
          const group = JSON.parse(groupText.slice(11));
          if (
            Array.isArray(group) &&
            group.length > 0 &&
            group.length <= 500 &&
            group.every(
              (t) =>
                typeof t.title === "string" &&
                Array.isArray(t.tags) &&
                Array.isArray(t.subtasks),
            )
          ) {
            e.preventDefault();
            const target = pasteTarget || {
              day: dayPanel
                ? periodRange(dayPanel)!.start
                : group[0].plannedDate,
              time: group[0].time || "",
            };
            void pasteGroup(group, target.day, target.time)
              .then(() => setNewOpen(false))
              .catch(() => {});
          }
        } catch {}
        return;
      }
      let todo = clipboard.current;
      const text = e.clipboardData?.getData("text/plain") || "";
      if (text.startsWith("RAUM_TASK:")) {
        try {
          const parsed = JSON.parse(text.slice(10));
          if (
            typeof parsed.title === "string" &&
            Array.isArray(parsed.subtasks) &&
            Array.isArray(parsed.tags)
          )
            todo = parsed;
        } catch {
          return;
        }
      } else if (text) return;
      if (!todo) return;
      e.preventDefault();
      if (pasteTarget)
        void duplicate(todo, pasteTarget.day, pasteTarget.time).then(() =>
          setNewOpen(false),
        );
      else if (dayPanel)
        void duplicate(
          todo,
          periodRange(dayPanel)!.start,
          todo.time || "",
        ).catch(handleError);
      else setToast({ text: "Zuerst eine Stelle im Kalender auswählen." });
    };
    window.addEventListener("keydown", key);
    document.addEventListener("copy", copy);
    document.addEventListener("cut", copy);
    document.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("keydown", key);
      document.removeEventListener("copy", copy);
      document.removeEventListener("cut", copy);
      document.removeEventListener("paste", paste);
    };
  }, [
    selected,
    settings,
    newOpen,
    picked,
    state.todos,
    state.events,
    state.dayNotes,
    calendarEventEdit,
    calendarDeleteOnly,
    zoneMode,
    overview,
    planning,
    dayPanel,
    pasteTarget,
    newSlot,
    selectedIds,
    selectionMode,
    anchor,
  ]);
  useEffect(() => {
    const forward = (e: Event) => {
      if (goForwardView()) e.preventDefault();
    };
    const inbox = (e: Event) => { e.preventDefault(); toggleNotes(); };
    const select = (e: Event) => {
      e.preventDefault();
      setZoneMode(false);
      toggleAreaSelection();
    };
    const removeSelection = (e: Event) => {
      if (calendarEventEdit || selectedIds.length) {
        e.preventDefault();
        if (calendarEventEdit) {
          if (!calendarDeleteOnly) void deleteGroup([calendarEventEdit.id]).catch(handleError);
        } else if (selectedIds.length === 1 && !/^(note-checkbox|note-tab|category-tab):/.test(selectedIds[0]) && !state.events.some((event)=>event.id===selectedIds[0])) {
          const task = state.todos.find((t) => t.id === selectedIds[0]);
          if (task) void remove(task).catch(handleError);
        } else if (!calendarDeleteOnly) void deleteGroup().catch(handleError);
      }
    };
    window.addEventListener("raum-view-forward", forward);
    window.addEventListener("raum-inbox-toggle", inbox);
    window.addEventListener("raum-selection-toggle", select);
    window.addEventListener("raum-selection-delete", removeSelection);
    return () => {
      window.removeEventListener("raum-view-forward", forward);
      window.removeEventListener("raum-inbox-toggle", inbox);
      window.removeEventListener("raum-selection-toggle", select);
      window.removeEventListener("raum-selection-delete", removeSelection);
    };
  }, [selectedIds, state.todos, state.events, calendarEventEdit, calendarDeleteOnly]);
  const lastCalendarClick=useRef<{x:number;y:number}>(null);
  useEffect(()=>{
    const remember=(event:PointerEvent)=>{lastCalendarClick.current={x:event.clientX,y:event.clientY};};
    window.addEventListener("pointerdown",remember,true);
    window.addEventListener("pointerup",remember,true);
    return ()=>{
      window.removeEventListener("pointerdown",remember,true);
      window.removeEventListener("pointerup",remember,true);
    };
  },[]);
  const [seriesQuestion, setSeriesQuestion] = useState<{
    title: string;
    deleting: boolean;
    multiple: boolean;
    anchor: {x:number;y:number}|null;
    resolve: (all: boolean | null) => void;
  } | null>(null);
  const calendarClick = useRef<ReturnType<typeof setTimeout> | null>(null);
  const calendarNameClicks = useRef(new Map<string,ReturnType<typeof setTimeout>>());
  useEffect(()=>{
    const clicks=calendarNameClicks.current;
    return ()=>{clicks.forEach(clearTimeout);clicks.clear();};
  },[]);
  useEffect(
    () => () => {
      if (calendarClick.current) clearTimeout(calendarClick.current);
    },
    [],
  );
  const askSeries = (title: string,deleting=false,multiple=false) =>
    new Promise<boolean | null>((resolve) =>
      setSeriesQuestion({ title, deleting, multiple, resolve, anchor:lastCalendarClick.current }),
    );
  const mutate = async (body: unknown, ask = true) => {
    if (ask) {
      const command = body as {
        action: string;
        todo?: Todo;
        id?: string;
        plannedDate?: string | null;
        time?: string;
        duration?: number | null;
        moves?: Partial<Todo>[];
        changes?: { id: string; before: Todo | null; after: Todo | null }[];
      };
      const updates: Todo[] =
        command.action === "save" && command.todo
          ? [command.todo]
          : command.action === "schedule"
            ? state.todos
                .filter((t) => t.id === command.id)
                .map((t) => ({
                  ...t,
                  plannedDate: command.plannedDate ?? null,
                  time: command.time || "",
                  duration: command.duration ?? null,
                }))
            : command.action === "move"
              ? (command.moves || []).flatMap((m) => {
                  const t = state.todos.find((t) => t.id === m.id);
                  return t ? [{ ...t, ...m }] : [];
                })
              : command.action === "batch"
                ? (command.changes || []).flatMap((c) =>
                    c.before ? [c.before] : [],
                  )
                : [];
      const expanded = new Map(updates.map((t) => [t.id, t]));
      const asked = new Set<string>();
      let scopeAsked = false;
      const deleted=new Set(command.action==="batch"?command.changes?.filter(c=>c.before===null).map(c=>c.id):[]);
      for(const id of [...deleted]){
        const source=state.todos.find(todo=>todo.id===id);
        if(!source?.seriesId || asked.has(source.seriesId))continue;
        asked.add(source.seriesId);
        scopeAsked=true;
        const chain=state.todos.filter(todo=>todo.seriesId===source.seriesId);
        const all=await askSeries(source.title,true,chain.filter(todo=>deleted.has(todo.id)).length>1);
        if(all===null)throw new Error("Löschen abgebrochen.");
        if(all)for(const todo of chain)deleted.add(todo.id);
      }
      for (const edited of updates) {
        const source = state.todos.find((t) => t.id === edited.id);
        if (
          !source?.seriesId ||
          asked.has(source.seriesId) ||
          !changedTaskFields(source, edited).length
        )
          continue;
        const chain = state.todos.filter((t) => t.seriesId === source.seriesId);
        asked.add(source.seriesId);
        scopeAsked = true;
        const all = await askSeries(source.title);
        if (all === null) throw new Error("Änderung abgebrochen.");
        if (all)
          for (const target of chain)
            expanded.set(target.id, applySeriesEdit(source, edited, target));
      }
      if (scopeAsked)
        body = {
          action: "batch",
          changes: [...[...expanded.values()].filter(todo=>!deleted.has(todo.id)).map((t) => ({
            id: t.id,
            before: t,
            after: state.todos.find((x) => x.id === t.id) || null,
          })),...[...deleted].map(id=>({id,before:null,after:state.todos.find(todo=>todo.id===id) || null}))],
        };
    }
    if (lock.current)
      throw new Error(
        "Eine Änderung wird gerade gespeichert. Bitte kurz warten.",
      );
    lock.current = true;
    taskWriteVersion.current++;
    setBusy(true);
    try {
      const before = (await api("/api/state")).todos as Todo[];
      const result = await api("/api/todos", body);
      remember(
        before,
        result.todos,
        result.deleted
          ? [{ id: result.deleted.id, messages: result.messages }]
          : result.deletedMany,
        result.lifeChange,
      );
      setState((prev) => ({ ...prev, todos: result.todos }));
      if (result.lifeChange)
        window.dispatchEvent(new Event("raum-life-changed"));
      return result;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const handleError = (e: unknown) => setToast({ text: (e as Error).message });
  const save = async (todo: Todo) => {
    await mutate({ action: "save", todo });
  };
  const planOnSave = (tasks:Todo[]) => scheduleUntimedOnSave(tasks,state.todos,state.events,new Date(),zones);
  const add = async (
    title: string,
    day: string | null,
    time = "",
    duration: number | null = null,
    color: Todo["color"] = "green",
    notes = "",
  ) => {
    try {
      const parsed = parseAppointmentInput(title);
      const plannedDate =
        parsed.plannedDate || day || (parsed.time ? dateKey(new Date()) : null);
      const scheduledTime = parsed.time || time;
      const task:Todo={
        ...newTodo(
          parsed.title || title,
          plannedDate,
          Math.max(
            0,
            ...state.todos
              .filter((t) => t.plannedDate === day)
              .map((t) => t.position),
          ) + 1,
        ),
        time: plannedDate ? scheduledTime : "",
        duration: parsed.duration ?? duration ?? (scheduledTime ? 60 : null),
        location: parsed.location || "",
        description: parsed.description,
        ...(day && plannedDate ? {tags:plannerPeriodTags([],"day",plannedDate)} : {}),
        color,
        notes,
      };
      await save(day ? planOnSave([task])[0] : task);
      setToast({ text: "Aufgabe hinzugefügt" });
    } catch (e) {
      handleError(e);
      throw e;
    }
  };
  const duplicate = async (todo: Todo, day: string, time = todo.time) => {
    try {
      const copy = {
        ...structuredClone(todo),
        id: crypto.randomUUID(),
        plannedDate: day,
        time,
        duration: todo.duration || (time ? 60 : null),
        done: false,
        position: state.todos.length + 1,
        createdAt: new Date().toISOString(),
        subtasks: todo.subtasks.map((s) => ({
          ...s,
          id: crypto.randomUUID(),
          done: false,
        })),
      };
      await save(copy);
      setSelected(null);
      setPicked(copy.id);
      setPasteTarget(null);
      setToast({ text: "Block dupliziert" });
    } catch (e) {
      handleError(e);
    }
  };
  const toggle = async (todo: Todo) => {
    try {
      await save({ ...todo, done: !todo.done });
    } catch (e) {
      handleError(e);
    }
  };
  const remove = async (todo: Todo) => {
    if (todo.seriesId) {
      setDeleteSeries({todo,anchor:lastCalendarClick.current});
      return;
    }
    try {
      const result = await mutate({ action: "delete", id: todo.id });
      setSelected(null);
      setToast({
        text: "Aufgabe gelöscht",
        undo: async () => {
          await mutate({
            action: "restore",
            todo: result.deleted,
            messages: result.messages,
          });
        },
      });
    } catch (e) {
      handleError(e);
    }
  };
  const reschedule = async (
    todo: Todo,
    change: TimeChange,
    day = todo.plannedDate,
  ) => {
    try {
      await mutate({
        action: "schedule",
        id: todo.id,
        plannedDate: day,
        ...change,
      });
      setToast({
        text: "Zeitraum geändert",
        undo: async () => {
          await mutate({
            action: "schedule",
            id: todo.id,
            plannedDate: todo.plannedDate,
            time: todo.time,
            duration: todo.duration,
          });
        },
      });
    } catch (e) {
      handleError(e);
    }
  };
  const rescheduleImported=async(event:CalendarEvent,details:EventSchedule)=>{
    if(event.start===details.start && event.end===details.end && event.allDay===details.allDay)return;
    try {
      if(await resolveImportedSeries(event,state.events,calendarTimeZone)){
        setCalendarDeleteOnly(false);
        setCalendarScheduleDraft({id:event.id,schedule:details});
        setCalendarEventEdit(event);
        return;
      }
      await api("/api/calendar-edit",{action:"event",id:event.connectionId,eventId:event.id,details});
      setState(current=>({...current,events:current.events.map(item=>item.id===event.id?{...item,...details}:item)}));
      setToast({text:"Importierter Termin geändert"});
    }catch(error){handleError(error);}
  };
  const setImportedOptional=async(event:CalendarEvent,optional:boolean)=>{
    try {
      await api("/api/calendar-edit",{action:"event",id:event.connectionId,eventId:event.id,
        details:{optional,optionalTimeZone:calendarTimeZone}});
      await load();
    }catch(error){handleError(error);}
  };
  const recolorAppointments=async(ids:string[],color:TaskColor)=>{
    try{
      const appointments=state.todos.filter(item=>item.plannedDate && ids.includes(item.id) && item.color!==color);
      if(appointments.length)await batchUpdate(appointments.map(item=>({...item,color})));
      const events=state.events.filter(item=>ids.includes(item.id) && item.color!==TASK_COLOR_HEX[color]);
      const updated=new Set<string>();
      for(const event of events){
        const scope=await resolveImportedSeries(event,state.events,calendarTimeZone);
        const key=event.connectionId+":"+(event.seriesId || calendarWeekdayKey(event,calendarTimeZone)?.key || event.id);
        if(scope && updated.has(key))continue;
        const all=scope ? await askSeries(importedEventDisplayTitle(event.title)) : false;
        if(all===null)return;
        await api("/api/calendar-edit",{action:all?"edit-series":"event",id:event.connectionId,eventId:event.id,
          scope:all?scope:"event",color:TASK_COLOR_HEX[color],timeZone:calendarTimeZone});
        if(all)updated.add(key);
        setState(current=>({...current,events:current.events.map(item=>item.id===event.id?{...item,color:TASK_COLOR_HEX[color]}:item)}));
      }
      if(events.length)await load();
    }catch(error){handleError(error);}
  };
  const navigateTask = (id: string, key: string, detail = false) => {
    const next = nextTask(
      state.todos.filter((t) => weekKeys.includes(t.plannedDate || "")),
      id,
      key,
    );
    if (next) {
      setPicked(next);
      setSelectedIds([next]);
      if (detail) setSelected(next);
    }
  };
  const openCalendarTask = (id: string, point?:CalendarPointer) => {
    setDetailPointer(point?{id,point}:null);
    setSelected(id);
    setPicked(id);
    setSelectedIds([id]);
  };
  const openNoteTask = (id:string) => {
    if(calendarClick.current)clearTimeout(calendarClick.current);
    calendarClick.current=setTimeout(()=>openCalendarTask(id),300);
  };
  const batchUpdate = async (todos: Todo[], ids: string[] = [], askSeries = true) => {
    try {
      await mutate({
        action: "batch",
        changes: [
          ...todos.map((t) => ({
            id: t.id,
            before: t,
            after: state.todos.find((x) => x.id === t.id) || null,
          })),
          ...ids.map((id) => ({
            id,
            before: null,
            after: state.todos.find((x) => x.id === id) || null,
          })),
        ],
      }, askSeries);
    } catch (e) {
      handleError(e);
      throw e;
    }
  };
  const storeInNote = async (tasks:Todo[], date:string, write?:()=>Promise<void>) => {
    if (write) await write();
    else {
      const content=noteWithTasks(state.dayNotes[date] || "",tasks,!!notebookFolder(date));
      await api("/api/notes",{date,content});
      setState((current)=>({...current,dayNotes:{...current.dayNotes,[date]:content}}));
    }
    await batchUpdate(tasks.map((todo)=>parkTask(todo,date)),[],false);
    setToast({text:"In Notizen abgelegt"});
  };
  const returnNoteTask = async (id:string) => {
    const task=state.todos.find((item)=>item.id===id && item.tags.includes("stored"));
    if(!task)return;
    const restored=restoreParkedTask(task,dateKey(new Date()));
    await batchUpdate([restored],[],false);
    if(restored.plannedDate){setAnchor(restored.plannedDate);setMobileDay(restored.plannedDate);}
    setToast({text:"Zurück im Kalender"});
  };
  const deleteGroup = async (ids = selectedIds) => {
    const events = state.events.filter((event) => ids.includes(event.id));
    const taskIds = state.todos.filter((todo) => ids.includes(todo.id)).map((todo) => todo.id);
    const imported=await Promise.all(events.map(async event=>({event,scope:await resolveImportedSeries(event,state.events,calendarTimeZone)})));
    if (imported.length===1 && ids.length===1 && imported[0].scope) {
      setCalendarDeleteOnly(true);
      setCalendarEventEdit(events[0]);
      return;
    }
    const importedGroups=new Map<string,boolean>();
    const groupKey=(event:CalendarEvent)=>JSON.stringify([event.connectionId,event.seriesId || calendarWeekdayKey(event,calendarTimeZone)?.key]);
    for(const {event,scope} of imported){
      if(!scope || importedGroups.has(groupKey(event)))continue;
      const key=groupKey(event);
      const all=await askSeries(importedEventDisplayTitle(event.title),true,imported.filter(item=>item.scope && groupKey(item.event)===key).length>1);
      if(all===null)return;
      importedGroups.set(key,all);
    }
    const noteTabsToClose=ids.filter(id=>id.startsWith("note-tab:")).map(id=>id.slice(9));
    const noteKeys=new Set(noteTabsToClose.filter(key=>!!notebookFolder(key)).flatMap(key=>
      [key,...Object.keys(state.dayNotes).filter(item=>notebookColumnParent(item)===key)]));
    if(state.todos.some(todo=>todo.tags.includes("stored") && !taskIds.includes(todo.id) &&
      [...noteKeys].some(key=>todo.tags.includes(parkedNoteTag(key)))))throw new Error("Verschiebe zuerst die Kalenderaufgaben aus der ausgewählten Notiz.");
    if (taskIds.length) await batchUpdate([], taskIds);
    const noteChanges=await Promise.all(Array.from(noteLegacyDelete.current.entries()).flatMap(([key,remove])=>{
      const legacyIds=noteKeys.has(key)?[]:ids.filter(id=>id.startsWith(`note-checkbox:${key}:`));
      return legacyIds.length?[remove(legacyIds).then(change=>({key,...change}))]:[];
    }));
    for(const key of noteKeys){
      noteChanges.push({key,before:state.dayNotes[key]||"",after:""});
      await saveJournalNote(key,"");
    }
    if(noteChanges.length)record({
      undo:async()=>{await Promise.all(noteChanges.map(({key,before})=>saveJournalNote(key,before)));},
      redo:async()=>{await Promise.all(noteChanges.map(({key,after})=>saveJournalNote(key,after)));},
    });
    for(const key of noteTabsToClose)closeNote(key);
    const categoryIds=ids.filter(id=>id.startsWith("category-tab:")).map(id=>id.slice(13));
    if(categoryIds.length){
      const life=await api("/api/life") as LifeState;
      const visible=new Set(lifeTabs(life).map(([id])=>id));
      await api("/api/life",{...life,hidden:[...life.hidden,...categoryIds.filter(id=>visible.has(id))]});
      window.dispatchEvent(new Event("raum-life-changed"));
    }
    const deletedGroups=new Set<string>();
    for(const {event,scope} of imported){
      const key=groupKey(event);
      const all=scope && importedGroups.get(key);
      if(all && deletedGroups.has(key))continue;
      await api("/api/calendar-edit",{action:"event",id:event.connectionId,eventId:event.id,scope:all?scope:"event",timeZone:calendarTimeZone,hidden:true});
      if(all)deletedGroups.add(key);
    }
    if (events.length) {
      setCalendarEventEdit(null);
      await load();
    }
    setSelectedIds([]);
    setPicked(null);
    setToast({ text: "Auswahl gelöscht" });
  };
  const pasteGroup = async (
    group: Todo[],
    day: string | null,
    time: string,
  ) => {
    if (!group.length) return;
    const moved = day ? moveTaskGroup(group, group[0], day, time) : group;
    const copies = moved.map((t, i) => ({
      ...structuredClone(t),
      id: crypto.randomUUID(),
      done: false,
      createdAt: new Date().toISOString(),
      position: state.todos.length + i + 1,
      subtasks: t.subtasks.map((s) => ({
        ...s,
        id: crypto.randomUUID(),
        done: false,
      })),
    }));
    await batchUpdate(copies);
    setSelectedIds(copies.map((t) => t.id));
    setPicked(copies[0]?.id || null);
    setToast({ text: `${copies.length} Termine eingefügt` });
  };
  const extendAcross = async (source: Todo, days: string[]) => {
    const dates = [...new Set(days)].filter((d) => d !== source.plannedDate);
    if (!dates.length) return;
    const copies = dates.map((day) => ({
      ...structuredClone(source),
      id: crypto.randomUUID(),
      seriesId: source.seriesId || source.id,
      plannedDate: day,
      done: false,
      createdAt: new Date().toISOString(),
      subtasks: source.subtasks.map((s) => ({
        ...s,
        id: crypto.randomUUID(),
        done: false,
      })),
    }));
    await mutate({
      action: "createMany",
      todos: copies,
      source: { ...source, seriesId: source.seriesId || source.id },
    });
    setDayPanel(null);
    setEditGroup([source.id, ...copies.map((t) => t.id)]);
    setSelected(source.id);
    setPicked(source.id);
  };
  const move = async ({
    active,
    over,
    activatorEvent,
    delta,
  }: DragEndEvent) => {
    setDragged(null);
    setDraggedImported(null);
    setCalendarDragPreview(null);
    setCalendarDragSlot(null);
    dragLane.current=null;
    if (!over || active.id === over.id) return;
    if(active.data.current?.calendarEventId){
      const event=state.events.find(item=>item.id===active.data.current?.calendarEventId);
      const target=over.data.current;
      if(!event || !target?.day || (target.kind!=="timegrid" && target.kind!=="periodday"))return;
      const time=calendarDragSchedule({active,over,activatorEvent,delta})?.time;
      await rescheduleImported(event,moveImportedEvent(event,target.day,time));
      return;
    }
    if(active.data.current?.kind==="calendar-zone"){
      const {zone,day,night}=active.data.current as {zone:CalendarZone;day:string;night:boolean};
      const target=over.data.current?.day as string|undefined;
      if(!target)return;
      const grid=document.querySelector<HTMLElement>(`[data-day-grid="${target}"]`);
      const scale=Number(grid?.dataset.minuteHeight)||0.55;
      const shift=Math.round((Date.parse(`${target}T00:00Z`)-Date.parse(`${day}T00:00Z`))/86400000);
      const length=zone.end-zone.start;
      const start=Math.max(0,Math.min(1440-length,zone.start+Math.round(delta.y/scale*(night?6:1)/15)*15));
      const advance=(date:string)=>dateKey(addDays(parseDate(date),shift));
      const {zones:next}=await api("/api/zones",{action:"save",zone:{
        ...zone,start,end:start+length,days:zone.days.map(advance),until:zone.until?advance(zone.until):"",
      }});
      setZones(next);
      return;
    }
    const legacy=active.data.current?.legacyTodo as {id:string;noteDate:string;index:number;title:string;done:boolean}|undefined;
    if(legacy){
      const target=over.data.current;
      if(target?.kind==="legacy-note-row" && target.noteDate===legacy.noteDate){
        target.onMove(legacy.index);
        return;
      }
      const removeLegacy=noteLegacyDelete.current.get(legacy.noteDate);
      if(!removeLegacy || !legacy.title.trim())return;
      let task={...newTodo(legacy.title.trim(),null,state.todos.length+1),done:legacy.done};
      let reordered:Todo[]=[];
      if(target?.kind==="note-todo"){
        const period=target.period as NotePeriod,important=!!target.important;
        const bucket=state.todos.filter((todo)=>waitingNoteTodo(todo,noteToday) && notePeriod(todo)===period && (todo.priority==="high")===important).sort((a,b)=>a.position-b.position);
        const before=bucket.findIndex((todo)=>todo.id===target.before);
        const position=before<0?bucket.length:before;
        task=putInNoteTodo(task,period,important,position);
        reordered=bucket.flatMap((todo,index)=>index>=position?[{...todo,position:index+1}]:[]);
      } else if(target?.kind==="timegrid" || target?.kind==="periodday"){
        const day=target.day as string;
        const period=legacy.noteDate.startsWith("week:")?"week":legacy.noteDate.startsWith("month:")?"month":"day";
        task={...putInNoteTodo(task,period,false,task.position),plannedDate:day};
        const grid=target.kind==="timegrid"?document.querySelector<HTMLElement>(`[data-day-grid="${day}"]`):null;
        if(grid)task={...task,...scheduleAt(dragStartMinute(active,activatorEvent,delta,grid.getBoundingClientRect().top,Number(grid.dataset.minuteHeight)||0.55),task.duration || 60)};
      } else return;
      await batchUpdate([task],[],false);
      try{await removeLegacy([legacy.id]);}catch(error){await batchUpdate([], [task.id], false);throw error;}
      if(reordered.length)await batchUpdate(reordered,[],false);
      setSelectedIds((current)=>current.filter((id)=>id!==legacy.id));
      return;
    }
    let source = state.todos.find(
      (t) => t.id === (active.data.current?.todoId || active.id),
    );
    const suggestion = active.data.current?.suggestion;
    if (!source && suggestion) {
      source = {
        ...newTodo(suggestion.title, null, state.todos.length + 1),
        color: suggestion.color || "green",
        tags: suggestion.tags,
        notes: suggestion.notes + (suggestion.url ? `\n${suggestion.url}` : ""),
      };
      if (over.data.current?.kind !== "todo-priority")
        await mutate({ action: "save", todo: source });
    }
    if (!source) return;
    if(over.data.current?.kind==="note-todo"){
      const {period,important,before}=over.data.current as {period:NotePeriod;important:boolean;before?:string};
      const selected=selectedIds.includes(source.id)
        ? state.todos.filter((todo)=>selectedIds.includes(todo.id) && (todo.id===source!.id || notePeriod(todo)))
        : [source];
      const ids=new Set(selected.map((todo)=>todo.id));
      if(before && ids.has(before))return;
      const bucket=state.todos.filter((todo)=>!ids.has(todo.id) && waitingNoteTodo(todo,noteToday) &&
        notePeriod(todo)===period && (todo.priority==="high")===important).sort((a,b)=>a.position-b.position);
      const index=before?bucket.findIndex((todo)=>todo.id===before):-1;
      const moveDown=selected.length===1 && index>=0 && notePeriod(source)===period &&
        (source.priority==="high")===important && waitingNoteTodo(source,noteToday) && source.position<bucket[index].position;
      bucket.splice(index<0?bucket.length:index+Number(moveDown),0,...selected);
      const updates=bucket.flatMap((todo,position)=>ids.has(todo.id)?[putInNoteTodo(todo,period,important,position)]:
        todo.position!==position?[{...todo,position}]:[]);
      if(updates.length)await batchUpdate(updates,[],false);
      return;
    }
    if(waitingNoteTodo(source,noteToday))source={...source,plannedDate:null,time:""};

    if (over.data.current?.kind === "eisenhower") {
      const moving = selectedIds.includes(source.id) ? state.todos.filter((t) => selectedIds.includes(t.id)) : [source];
      await batchUpdate(moving.map((todo) => ({ ...todo, tags: withQuadrant(plannerPeriodTags(todo.tags,over.data.current?.period,anchor), over.data.current?.quadrant) })));
      return;
    }
    if (over.data.current?.kind === "note-storage") {
      const tasks = selectedIds.includes(source.id) ? state.todos.filter((t) => selectedIds.includes(t.id)) : [source];
      const date=over.data.current.date as string|undefined;
      if(!date)return;
      const content=noteWithTasks(over.data.current.value || state.dayNotes[date] || "",tasks,!!notebookFolder(date));
      if(typeof over.data.current.save!=="function")return;
      const saveNote=over.data.current.save;
      await storeInNote(tasks,date,()=>saveNote(content));
      return;
    }
    if(source.tags.includes("stored")) {
      const data=over.data.current;
      const target=state.todos.find((todo)=>todo.id===over.id);
      const day=data?.day || (target ? taskDay(target) : String(over.id).replace(/^tab:/,""));
      if(typeof day==="string" && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
        const grid=data?.kind==="timegrid" ? document.querySelector<HTMLElement>(`[data-day-grid="${day}"]`) : null;
        const change=grid ? scheduleAt(dragStartMinute(active,activatorEvent,delta,grid.getBoundingClientRect().top,
          Number(grid.dataset.minuteHeight)||0.55),source.duration || 60) : {time:"",duration:source.duration};
        await batchUpdate([restoreParkedTask(source,day,{day,...change})],[],false);
        setToast({text:"Zurück im Kalender"});
        return;
      }
    }
    if (over.data.current?.kind === "goal-category") {
      const category = `c:${over.data.current.categoryId}`;
      const tasks = selectedIds.includes(source.id)
        ? state.todos.filter((t) => selectedIds.includes(t.id))
        : [source];
      await batchUpdate(
        tasks.map((t) => ({ ...t, tags: [...new Set([...t.tags, category])] })),
      );
      return;
    }
    if (over.data.current?.kind === "inbox-return") {
      const returning =
        selectedIds.length > 1 && selectedIds.includes(source.id)
          ? state.todos.filter((t) => selectedIds.includes(t.id))
          : [source];
      await batchUpdate(
        returning.map((todo, i) => ({
          ...todo,
          plannedDate: null,
          time: "",
          duration: null,
          position: state.todos.length + i + 1,
        })),
      );
      setToast({
        text:
          returning.length > 1
            ? "Aufgaben zurück in der Inbox"
            : "Aufgabe zurück in der Inbox",
      });
      return;
    }
    if (source && over.data.current?.kind === "todo-priority") {
      const data = over.data.current;
      const inferred = source.priority;
      if (
        selectedIds.length > 1 &&
        selectedIds.includes(source.id) &&
        !suggestion
      ) {
        let current = state.todos;
        const changed = new Set<string>();
        for (const id of selectedIds) {
          const task = current.find((t) => t.id === id);
          if (!task) continue;
          const updates = priorityOrder(
            current,
            task,
            data.beforeId ?? null,
            data.priority || inferred,
            data.horizon,
          );
          updates.forEach((t) => changed.add(t.id));
          current = current.map((t) => updates.find((u) => u.id === t.id) || t);
        }
        await batchUpdate(current.filter((t) => changed.has(t.id)));
        return;
      }
      const updated = priorityOrder(
        state.todos,
        source,
        data.beforeId ?? null,
        data.priority || inferred,
        data.horizon,
      );
      if (suggestion) {
        const current = (await api("/api/state")).todos as Todo[];
        await mutate({
          action: "batch",
          changes: updated.map((t) => ({
            id: t.id,
            before: t,
            after: current.find((x) => x.id === t.id) || null,
          })),
        });
      } else await batchUpdate(updated);
      return;
    }

    if (["periodday", "periodpanel"].includes(over.data.current?.kind)) {
      const day = over.data.current!.day as string;
      if (selectedIds.length > 1 && selectedIds.includes(source.id)) {
        await batchUpdate(
          moveTaskGroup(
            state.todos.filter((t) => selectedIds.includes(t.id)),
            source,
            day,
          ),
        );
        if (!source.time) {
          setDayPanel(null);
          setEditGroup(selectedIds);
          setSelected(source.id);
        }
        return;
      }
      await mutate({
        action: "schedule",
        id: source.id,
        plannedDate: day,
        time: source.time || "",
        duration: source.duration,
      });
      setDayPanel(null);
      setEditGroup([source.id]);
      setSelected(source.id);
      setPicked(source.id);
      return;
    }
    if (over.data.current?.kind === "timegrid") {
      const day = over.data.current!.day as string;
      const change=calendarDragSchedule({active,over,activatorEvent,delta},source.duration || 60);
      if(!change)return;
      if (selectedIds.length > 1 && selectedIds.includes(source.id)) {
        await batchUpdate(
          moveTaskGroup(
            state.todos.filter((t) => selectedIds.includes(t.id)),
            source,
            day,
            change.time,
          ),
        );
        return;
      }
      await reschedule(source,{time:change.time,duration:change.duration},day);
      return;
    }
    const target = state.todos.find((t) => t.id === over.id);
    const day = target
      ? taskDay(target)
      : ["inbox", "tab:inbox"].includes(String(over.id))
        ? null
        : String(over.id).replace(/^tab:/, "");
    if (day !== null && !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    if (selectedIds.length > 1 && selectedIds.includes(source.id)) {
      await batchUpdate(
        state.todos
          .filter((t) => selectedIds.includes(t.id))
          .map((t, i) => ({
            ...t,
            plannedDate: day,
            time: "",
            position: state.todos.length + i,
          })),
      );
      return;
    }
    const list = state.todos
      .filter((t) => taskDay(t) === day && t.id !== source.id)
      .sort((a, b) => a.position - b.position);
    let index = target
      ? list.findIndex((t) => t.id === target.id)
      : list.length;
    if (
      target &&
      source.plannedDate === day &&
      source.position < target.position
    )
      index++;
    list.splice(Math.max(0, index), 0, { ...source, plannedDate: day });
    const moves = list.map((t, position) => ({
      id: t.id,
      plannedDate: t.id === source.id ? day : t.plannedDate,
      position,
      time: t.id === source.id ? "" : t.time,
    }));
    const old = state.todos
      .filter((t) => moves.some((m) => m.id === t.id))
      .map((t) => ({
        id: t.id,
        plannedDate: t.plannedDate,
        position: t.position,
        time: t.time,
      }));
    try {
      await mutate({ action: "move", moves });
      setToast({
        text:
          source.plannedDate === day
            ? "Reihenfolge geändert"
            : "Aufgabe verschoben",
        undo: async () => {
          await mutate({ action: "move", moves: old });
        },
      });
    } catch (e) {
      handleError(e);
    }
  };
  const start = monday(parseDate(anchor));
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const weekKeys = days.map(dateKey);
  const end = days[6];
  const calendarEvents = state.events.filter((event)=>!hiddenCalendars.includes(event.connectionId));
  useEffect(()=>{
    const update=()=>{
      const rows=Array.from(document.querySelectorAll<HTMLElement>("[data-notebook-todo][data-task-id]"))
        .filter(row=>selectedIds.includes(row.dataset.taskId || "") && row.getClientRects().length);
      const rect=rows.length===selectedIds.length && rows[0]?.getBoundingClientRect();
      setSelectedTodoBar(rect?{left:Math.max(8,Math.min(innerWidth-120,rect.left)),top:Math.max(8,rect.top-40)}:null);
    };
    update();
    window.addEventListener("scroll",update,true);
    window.addEventListener("resize",update);
    return ()=>{window.removeEventListener("scroll",update,true);window.removeEventListener("resize",update);};
  },[selectedIds]);
  const calendarTodos = hiddenCalendars.includes("lifemap") ? [] : state.todos.filter((todo)=>!todo.tags.includes("stored") && !waitingNoteTodo(todo,noteToday))
    .map((todo)=>({...todo,calendarGroupColor:nativeGroupColor(todo.title,nativeCalendar.rules)}));
  const current = state.todos.find((todo)=>todo.id===selected);
  const eventsFor = (day: string) =>
    calendarEvents.filter((e) =>
      e.allDay
        ? e.start.slice(0, 10) <= day && e.end.slice(0, 10) > day
        : new Date(e.start) <
            new Date(`${dateKey(addDays(parseDate(day), 1))}T00:00:00`) &&
          new Date(e.end) > new Date(`${day}T00:00:00`),
    );
  const navigate = useCallback(
    (direction: number) => {
      const next = parseDate(navigationAnchor.current);
      if (overview === "month") next.setDate(1);
      if (overview === "year") next.setMonth(0, 1);
      if (overview === "year") next.setFullYear(next.getFullYear() + direction);
      else if (overview === "month") next.setMonth(next.getMonth() + direction);
      else next.setDate(next.getDate() + direction * (overview==="day"?1:7));
      navigationAnchor.current = dateKey(next);
      setAnchor(dateKey(next));
      setMobileDay(dateKey(next));
    },
    [overview],
  );
  useEffect(()=>{
    const onArrow=(event:KeyboardEvent)=>{
      if(event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        (event.key!=="ArrowLeft" && event.key!=="ArrowRight") ||
        selectionMode || selected || newOpen || dayPanel || planning || settings || calendarEventEdit || calendarSettings || zoneEdit ||
        journalDate || notebookSettings || columnSettings || notebookRowColumn ||
        document.querySelector('[aria-modal="true"],[role="menu"]') ||
        (event.target instanceof Element && event.target.closest("input,textarea,select,[contenteditable],[role=separator],.calendar-bottom-notes :is(button,a),.resource-drawer,.shortcut-welcome")))return;
      event.preventDefault();
      navigate(event.key==="ArrowLeft"?-1:1);
    };
    window.addEventListener("keydown",onArrow);
    return ()=>window.removeEventListener("keydown",onArrow);
  },[navigate,selectionMode,selected,newOpen,dayPanel,planning,settings,calendarEventEdit,calendarSettings,zoneEdit,journalDate,notebookSettings,columnSettings,notebookRowColumn]);

  const stepActiveNote=(direction:number)=>{
    if(activeNotebookPeriod)openPeriodNote(stepNotebookPeriod(plannerNoteKey,activeNotebookPeriod,direction));
  };

  const inboxAdd: React.ComponentProps<typeof LifeInbox>["onAdd"] = async (
    title,
    tags,
    notes,
    color,
  ) => {
    const daily = /\b(jeden\s+tag|täglich|taeglich|immer)\b/i.test(title);
    const todayKey=dateKey(new Date());
    const parsed = parseAppointmentInput(title.replace(/\b(jeden\s+tag|täglich|taeglich|immer)\b/gi, " "), todayKey, todayKey);
    const task = {
      ...newTodo(
        parsed.title || title,
        parsed.plannedDate || todayKey,
        state.todos.length + 1,
      ),
      time: parsed.time || "",
      duration: parsed.duration ?? (parsed.time ? 60 : null),
      location: parsed.location || "",
      description: parsed.description,
      tags: tags.includes("h:day") ? plannerPeriodTags(tags,"day",parsed.plannedDate || todayKey) : tags,
      notes,
      color: color || "green",
    };
    await mutate({ action: "save", todo: task });
    if (daily) {
      const base = parseDate(task.plannedDate || dateKey(new Date()));
      await batchUpdate(Array.from({ length: 365 }, (_, index) => ({ ...task, id: crypto.randomUUID(), plannedDate: dateKey(addDays(base, index + 1)) })));
      setToast({ text: "Tägliche Wiederholung für die nächsten 366 Tage angelegt." });
    }
  };
  const [autoPlanning,setAutoPlanning]=useState(false);
  const [autoPlanError,setAutoPlanError]=useState("");
  const autoPlanNotes = async () => {
    const range = plannerNotePeriod === "day" ? {start:anchor,end:anchor} : goalRange(anchor,plannerNotePeriod);
    const tasks = state.todos.filter((todo)=>{
      const day = taskDay(todo);
      return !todo.done && !todo.time && !todo.tags.includes("stored") && !waitingNoteTodo(todo,noteToday) && (isFlexibleTask(todo) || !day || (day>=range.start && day<=range.end));
    }).map((todo)=>({...todo,priority:todo.priority==="high" || quadrantOf(todo.tags)==="1" ? "high" as const : taskImportant(todo) ? "medium" as const : "low" as const}));
    if (!tasks.length) throw new Error(state.todos.some((todo)=>!todo.done && todo.tags.includes("stored"))
      ? "Aufgaben im Notizfeld werden ausgelassen. Doppelklicke eine Aufgabe, um sie zurück in den Kalender zu holen."
      : "Für diesen Zeitraum gibt es keine offenen Aufgaben ohne Uhrzeit.");
    const now=new Date();
    let result = autoSchedule(
      tasks,
      state.todos,
      state.events,
      range,
      now,
      zones,
    );
    const flexible=result.skipped.filter(isFlexibleTask);
    if(flexible.length){
      const today=dateKey(now);
      const nextStart=range.end<today?today:dateKey(addDays(parseDate(range.end),1));
      const nextEnd=dateKey(addDays(parseDate(nextStart),6));
      const next=autoSchedule(flexible,[...state.todos,...result.scheduled],state.events,{start:nextStart,end:nextEnd},now,zones);
      const added=new Set(next.scheduled.map((todo)=>todo.id));
      result={scheduled:[...result.scheduled,...next.scheduled],skipped:result.skipped.filter((todo)=>!added.has(todo.id))};
    }
    if (!result.scheduled.length)
      throw new Error(
        "Im gewählten Zeitraum ist kein freier Platz in den passenden Zonen oder regulären Planungszeiten verfügbar.",
      );
    await batchUpdate(result.scheduled.map((t) => ({ ...t, priority: state.todos.find((original) => original.id === t.id)?.priority || t.priority })), [], false);
    setSelectedIds([]);
    setPicked(null);
    setToast({
      text: `${result.scheduled.length} Aufgaben eingeplant${result.skipped.length ? ` · ${result.skipped.length} bleiben ohne Uhrzeit` : ""}`,
    });
  };
  const calendarFilters = (
    <div className="calendar-quick-filters" aria-label="Sichtbare Kalender">
      {[nativeCalendar,...state.connections].map((calendar)=>(
        <div className="calendar-visibility-row" key={calendar.id} title={calendar.name}>
          <button className="calendar-visibility-name" type="button"
            title="Klick zum Ein- oder Ausblenden · Doppelklick für Einstellungen"
            onClick={(event)=>{
              if(event.detail===0){toggleCalendar(calendar.id);return;}
              clearTimeout(calendarNameClicks.current.get(calendar.id));
              if(event.detail===1)calendarNameClicks.current.set(calendar.id,setTimeout(()=>{
                calendarNameClicks.current.delete(calendar.id);
                toggleCalendar(calendar.id);
              },350));
            }}
            onDoubleClick={()=>{
              clearTimeout(calendarNameClicks.current.get(calendar.id));
              calendarNameClicks.current.delete(calendar.id);
              setSelectionMode(false);
              setCalendarSettingsId(calendar.id);
            }}>{calendar.name}</button>
          <input type="checkbox" aria-label={`${calendar.name} anzeigen`} checked={!hiddenCalendars.includes(calendar.id)} onChange={()=>toggleCalendar(calendar.id)} style={{accentColor:calendar.color}}/>
        </div>
      ))}
    </div>
  );
  useActionHints(shortcutHints.enabled);

  usePanelSwipe({
    navigate,
    stepJournal: direction=>setNotebookJournalDate(current=>dateKey(addDays(parseDate(current ?? anchor),direction))),
    stepNotes:activeNotebookPeriod && !notebookMap ? direction=>{
      const now=performance.now();
      if(now-notebookSwipeAt.current<650)return;
      notebookSwipeAt.current=now;
      stepActiveNote(direction);
    } : undefined,
    openDetail: () => {
      if (picked && state.todos.some((todo) => todo.id === picked))
        setSelected(picked);
      else {
        setNewSlot({ day: dateKey(new Date()), time: "", drawn: false });
        setNewOpen(true);
      }
    },
    storageOpen,
    setStorage: setStorageOpen,
    detailOpen: Boolean(selected || newOpen),
    blocked: Boolean(dragged || selected || dayPanel || planning || settings || newOpen || calendarEventEdit || calendarSettings || zoneEdit),
  });

  const savedDragTasks=dragged
    ? selectedIds.includes(dragged.id) ? state.todos.filter(todo=>selectedIds.includes(todo.id)) : [dragged]
    : [];
  const shownDragTasks=dragged && calendarDragSlot
    ? moveTaskGroup(savedDragTasks,dragged,calendarDragSlot.day,calendarDragSlot.time) : savedDragTasks;
  const shownImportedDrag=draggedImported && calendarDragSlot
    ? moveImportedEvent(draggedImported,calendarDragSlot.day,calendarDragSlot.time) : draggedImported;
  const syncCalendarDragSlot=(event:DragMoveEvent)=>{
    const next=event.active.data.current?.timed?calendarDragSchedule(event):null;
    setCalendarDragSlot(current=>current?.time===next?.time && current?.day===next?.day ? current : next);
  };
  return (
    <div
      className={`app-shell ${selectionMode ? "area-selection-mode" : ""}`}
      data-desktop-ready={!loading || undefined}
      tabIndex={-1}
      {...areaSelection.bind}
      onContextMenu={(event) => {
        if (event.defaultPrevented) return;
        const target = event.target as Element;
        if (target.closest("input,textarea,select,[contenteditable],[role=dialog],[role=menu]") &&
            !target.closest("[data-task-id].group-selected")) return;
        const id=target.closest<HTMLElement>("[data-task-id],[data-calendar-event]")?.dataset;
        const clicked=id?.taskId || id?.calendarEvent;
        const ids=clicked && !selectedIds.includes(clicked) ? [clicked] : selectedIds;
        if(ids.length){
          event.preventDefault();
          const appointment=!!clicked && (state.todos.some(todo=>todo.id===clicked && !!todo.plannedDate) ||
            state.events.some(item=>item.id===clicked));
          setSelectionMenu({x:event.clientX,y:event.clientY,ids,appointment});
        }
      }}
      onClickCapture={(event) => {
        areaSelection.bind.onClickCapture(event);
        if (event.isPropagationStopped()) return;
        const target=event.target as Element;
        if(target.closest("[data-attendance-check]"))return;
        if(journalDate && target.closest(".calendar-workspace") &&
          (target.closest(".time-slot") || !target.closest("button,a,input,textarea,select,label,summary,[contenteditable],[role=separator],[data-task-id],[data-calendar-event],.zone-block,.calendar-bottom-notes")))setJournalDate(null);
        if(target.closest(".notepad-size-options,.notepad-size-grip,.resize-handle"))return;
        const calendarCreation=target.closest("[data-day-grid],.calendar-overview-large")&&!target.closest("[data-task-id],input,textarea");
        notesClickCandidate.current=!!calendarCreation&&notesPosition==="open";
        const notePanel=target.closest(".calendar-bottom-notes");
        const blankNoteArea=notePanel && !target.closest("button,a,input,textarea,select,label,summary,[contenteditable],[role=separator],[data-task-id],.selection-toolbar,.note-text-column,.notebook-sidebar");
        if(!selectionMode && blankNoteArea && visibleNotesPosition==="below"){
          toggleNotes();
          return;
        }
        if (blankNoteArea || target.matches(".main-content,.planner-toolbar,.calendar-toolbar-leading,.calendar-category-bar,.calendar-category-zone,.timeline-scroll,.timeline-head,.timeline-body,.timeline-gutter-head,.time-axis,.time-axis span,.calendar-overview-large")) {
          if(!calendarCreation)notesBeforeCreation.current=false;
          setNotesPosition((position)=>position==="open"?"closing":position);
        }
        const node = (event.target as Element).closest<HTMLElement>(
          "[data-calendar-task],[data-calendar-event]",
        );
        if (
          !node ||
          !(event.target as Element).closest(
            ".timeline,.timeline-scroll,.calendar-overview",
          )
        )
          return;
        event.stopPropagation();
        if (calendarClick.current) clearTimeout(calendarClick.current);
        if (event.detail > 1) return;
        const id = node.dataset.calendarTask,
          eventId = node.dataset.calendarEvent;
        if (eventId) {
          const imported = state.events.find((item) => item.id === eventId);
          if (!imported) return;
                setSelected(null);
          setPicked(eventId);
          setSelectedIds([eventId]);
          setCalendarEventEdit(imported);
          return;
        }
        const pointer=event.detail?{x:event.clientX,y:event.clientY}:undefined;
        const open = () => { if(id)openCalendarTask(id,pointer); };
        if (event.detail === 0) open();
        else calendarClick.current = setTimeout(open, 300);
      }}
      onDoubleClickCapture={(event) => {
        const noteTask=(event.target as Element).closest<HTMLElement>("[data-note-task]");
        if(noteTask?.dataset.noteTask){
          event.preventDefault();event.stopPropagation();
          if(calendarClick.current)clearTimeout(calendarClick.current);
          void returnNoteTask(noteTask.dataset.noteTask).catch(handleError);
          return;
        }
        const node = (event.target as Element).closest<HTMLElement>(
          "[data-calendar-task],[data-calendar-event]",
        );
        if (
          !node ||
          !(event.target as Element).closest(
            ".timeline,.timeline-scroll,.calendar-overview",
          )
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        if (calendarClick.current) clearTimeout(calendarClick.current);
        if (node.dataset.calendarEvent) {const imported=state.events.find((e)=>e.id===node.dataset.calendarEvent);if(imported)setCalendarEventEdit(imported);}
        else {
          const task=state.todos.find((todo)=>todo.id===node.dataset.calendarTask);
          if(task){
            const noteKey=currentNotebookLayout.kind==="journal" ? notebookHome : plannerNoteKey;
            if(noteKey!==plannerNoteKey)openNote(noteKey);
            const write=noteKey===plannerNoteKey ? noteStore.current : null;
            void storeInNote([task],noteKey,write?()=>write([task]):undefined)
              .then(()=>setNotesPosition("open")).catch(handleError);
          }
        }
      }}
    >
      <ResourceDrawer
        open={storageOpen}
        pinned={storagePinned}
        onOpen={() => setStorageOpen(true)}
        onToggle={toggleStorage}
        onClose={closeStorage}
        headerControls={<>
          <IconButton
            title={dark ? "Helles Design" : "Dunkles Design"}
            onClick={() => {
              const previous = dark;
              setDark(!dark);
              record({
                undo: async () => setDark(previous),
                redo: async () => setDark(!previous),
              });
            }}
          >
            {dark ? <Sun size={16} /> : <Moon size={16} />}
          </IconButton>
          <IconButton
            title="Kalender & Einstellungen"
            onClick={() => setSettings(true)}
          >
            <Settings2 size={16} />
          </IconButton>
        </>}
      />
      <AppointmentNotices reminders={reminders} onOpen={item=>{
        setAnchor(item.day);setMobileDay(item.day);setOverview(null);setSelected(item.id);
      }}/>
      {shortcutHints.firstUse && (
        <ShortcutWelcome onChoose={shortcutHints.configure} />
      )}
      {areaSelection.rect && (
        <div
          className="selection-rectangle global-selection-rectangle"
          style={areaSelection.rect}
        />
      )}
      {selectionMenu && <section ref={selectionPanel} role="menu" className="planner-selection-menu selection-toolbar"
        data-calendar-menu={selectionMenu.appointment || undefined}
        style={{position:"fixed",zIndex:1000}}>
        {selectionMenu.appointment && <ColorPicker showNumbers={false}
          value={selectionMenu.ids.length===1 ? (state.todos.find(todo=>todo.id===selectionMenu.ids[0])?.color ??
            TASK_COLOR_VALUES.find(color=>TASK_COLOR_HEX[color]===state.events.find(item=>item.id===selectionMenu.ids[0])?.color) ?? null) : null}
          onChange={color=>{setSelectionMenu(null);void recolorAppointments(selectionMenu.ids,color);}}/>}
        {selectionMenu.ids.length===1 && state.events.filter(event=>event.id===selectionMenu.ids[0]).map(event=>
          <button key={event.id} role="menuitem" onClick={()=>{setSelectionMenu(null);void setImportedOptional(event,!event.optional);}}>
            {event.optional?"Optional entfernen":"Als optional markieren"}
          </button>)}
        <button role="menuitem" onClick={() => {setSelectionMenu(null);void deleteGroup(selectionMenu.ids).catch(handleError);}}>
          {selectionMenu.ids.length===1?"Löschen":"Auswahl löschen"}
        </button>
        {!selectionMenu.appointment && <button role="menuitem" onClick={()=>setSelectionMenu(null)}>Abbrechen</button>}
      </section>}
      {selectedTodoBar && !selectionMode && <div className="note-format note-selection-toolbar selection-toolbar"
        style={selectedTodoBar} role="group" aria-label="Ausgewählte To-dos markieren">
        {([["red","Rote"],["yellow","Gelbe"],["green","Grüne"]] as const).map(([flag,name])=><button key={flag}
          type="button" aria-label={`${name} To-do-Flagge`} data-note-flag={flag} onClick={()=>
            window.dispatchEvent(new CustomEvent("lifemap-notebook-flags",{detail:{ids:selectedIds,flag}}))}><Flag size={14}/></button>)}
      </div>}
      <DndContext
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        sensors={sensors}
        collisionDetection={(args) => {
          if(args.active.data.current?.calendarEventId){
            const scoped={...args,droppableContainers:args.droppableContainers.filter(item=>["timegrid","periodday"].includes(item.data.current?.kind))};
            return args.pointerCoordinates?pointerWithin(scoped):closestCorners(scoped);
          }
          if(args.active.data.current?.kind==="calendar-zone"){
            const scoped={...args,droppableContainers:args.droppableContainers.filter((item)=>item.data.current?.kind==="timegrid")};
            return args.pointerCoordinates?pointerWithin(scoped):closestCorners(scoped);
          }
          if (args.active.data.current?.kind === "life-tab") {
            const filtered = {
              ...args,
              droppableContainers: args.droppableContainers.filter(
                (c) => c.data.current?.kind === "life-tab" && c.data.current.scope===args.active.data.current?.scope,
              ),
            };
            const tabHits = pointerWithin(filtered);
            return tabHits.length ? tabHits : closestCorners(filtered);
          }
          const scoped = {
            ...args,
            droppableContainers: dayPanel
              ? args.droppableContainers.filter((container)=>container.node.current?.closest('.day-panel[role="dialog"]'))
              : args.droppableContainers,
          };
          const hits = pointerWithin(scoped);
          const timeGrid=hits.find(hit=>scoped.droppableContainers.some(c=>c.id===hit.id && c.data.current?.kind==="timegrid"));
          if(dragLane.current && timeGrid && args.pointerCoordinates){
            const candidate=scoped.droppableContainers.find(c=>c.id===timeGrid.id);
            const lane=scoped.droppableContainers.find(c=>c.data.current?.kind==="timegrid" && c.data.current?.day===dragLane.current);
            const bounds=lane && args.droppableRects.get(lane.id);
            const {x,y}=args.pointerCoordinates;
            if(lane && bounds && y>=bounds.top && y<=bounds.bottom && withinCalendarDragLane(x,bounds.left,bounds.right))
              return [{id:lane.id}];
            dragLane.current=candidate?.data.current?.day ?? null;
          }
          if (hits.length)
            return [...hits].sort(
              (a, b) =>
                Number(
                  Boolean(
                    args.droppableContainers.find((c) => c.id === b.id)?.data
                      .current?.priority,
                  ),
                ) -
                  Number(
                    Boolean(
                      args.droppableContainers.find((c) => c.id === a.id)?.data
                        .current?.priority,
                    ),
                  ) ||
                (args.droppableRects.get(a.id)?.width || 0) *
                  (args.droppableRects.get(a.id)?.height || 0) -
                  (args.droppableRects.get(b.id)?.width || 0) *
                    (args.droppableRects.get(b.id)?.height || 0),
            );
          if (
            args.pointerCoordinates &&
            (dayPanel || selected || settings || planning || newOpen)
          )
            return [];
          return closestCorners(scoped);
        }}
        onDragStart={(e) =>{
          setTimedDrag(e.active.data.current?.timed===true && !!e.active.data.current?.todoId);
          const target=e.activatorEvent.target;
          const grouped=selectedIds.length>1 && selectedIds.includes(String(e.active.data.current?.todoId));
          setCalendarDragPreview(!grouped && e.active.data.current?.timed && target instanceof Element ? copyCalendarDragBlock(target) : null);
          dragLane.current=e.active.data.current?.timed?e.active.data.current?.day ?? null:null;
          setDraggedImported(state.events.find(event=>event.id===e.active.data.current?.calendarEventId) ?? null);
          setDragged(
            state.todos.find(
              (t) => t.id === (e.active.data.current?.todoId || e.active.id),
            ) ||
              (e.active.data.current?.legacyTodo
                ? newTodo(e.active.data.current.legacyTodo.title,null,0)
                : e.active.data.current?.suggestion
                ? {
                    ...newTodo(e.active.data.current.suggestion.title, null, 0),
                    color: e.active.data.current.suggestion.color || "green",
                  }
                : null),
          );
        }}
        onDragMove={syncCalendarDragSlot}
        onDragOver={syncCalendarDragSlot}
        onDragCancel={()=>{setDragged(null);setDraggedImported(null);setCalendarDragPreview(null);setCalendarDragSlot(null);dragLane.current=null;}}
        onDragEnd={(event)=>{
          if (event.active.data.current?.kind === "life-tab") {
            if (event.over?.data.current?.kind === "life-tab")
              window.dispatchEvent(
                new CustomEvent("raum-tab-reorder", {
                  detail: {
                    active: event.active.data.current.tabId,
                    over: event.over.data.current.tabId,
                    scope: event.active.data.current.scope,
                  },
                }),
              );
            return;
          }
          void move(event).catch(handleError);
        }}
      >
        <div ref={workspaceRef} className={`workspace calendar-workspace ${visibleNotesPosition==="open"?"notes-overlay-active":""}`}>
          <main className="main-content">
            <div className="planner-toolbar">
              <div className="calendar-toolbar-leading">
              <div className="week-nav">
                <button type="button" className="calendar-step-button" aria-label="Vorheriger Kalenderzeitraum"
                  title="Vorheriger Kalenderzeitraum" onClick={()=>{setDatePreview(null);navigate(-1);}}><ArrowLeft size={16}/></button>
                <h2
                  className="overview-nav date-navigation"
                  {...datePreviewHover}
                >
                  <button
                    aria-label="Wochenübersicht öffnen"
                    onClick={() => {
                      setOverview(null);
                      setDatePreview(null);
                    }}
                    onMouseEnter={() =>
                      setDatePreview(`month:${anchor.slice(0, 7)}-01`)
                    }
                  >
                    {overview==="day"?`${parseDate(anchor).getDate()}.`:`${start.getDate()}.–${end.getDate()}.`}
                  </button>
                  <button
                    aria-label="Monatsübersicht öffnen"
                    onClick={() => {
                      setOverview("month");
                      setAnchor(`${anchor.slice(0, 7)}-01`);
                      setDatePreview(null);
                    }}
                    onMouseEnter={() =>
                      setDatePreview(`month:${anchor.slice(0, 7)}-01`)
                    }
                  >
                    {parseDate(anchor).toLocaleDateString("de-DE", {
                      month: "long",
                    })}
                  </button>
                  <button
                    className="header-year"
                    aria-label="Jahresübersicht öffnen"
                    onClick={() => {
                      setOverview("year");
                      setAnchor(`${anchor.slice(0, 4)}-01-01`);
                      setDatePreview(null);
                    }}
                    onMouseEnter={() =>
                      setDatePreview(`year:${anchor.slice(0, 4)}-01-01`)
                    }
                  >
                    {anchor.slice(2, 4)}
                  </button>
                  {datePreview && (
                    <div ref={datePreviewScroll} className="header-date-preview" data-escape-layer>
                      <strong className="date-preview-label">{datePreview.startsWith("year:")?datePreview.slice(5,9):
                        parseDate(datePreview.slice(6)).toLocaleDateString("de-DE",{month:"long",year:"numeric"})}</strong>
                      <button
                        hidden
                        data-close
                        type="button"
                        onClick={() => setDatePreview(null)}
                      >
                        Schließen
                      </button>
                      <CalendarOverview
                        onToggle={toggle}
                        period={datePreview}
                        todos={calendarTodos}
                        events={calendarEvents}
                        connections={state.connections}
                        onPick={(day) => {
                          setPasteTarget({ day, time: "" });
                          setAnchor(day);
                          setMobileDay(day);
                          setOverview(null);
                          setDatePreview(null);
                        }}
                        onNavigatePeriod={(period) => {
                          setAnchor(period.anchor);
                          setMobileDay(period.anchor);
                          setOverview(period.view);
                          setDatePreview(null);
                        }}
                      />
                    </div>
                  )}
                </h2>
                <button type="button" className="calendar-step-button" aria-label="Nächster Kalenderzeitraum"
                  title="Nächster Kalenderzeitraum" onClick={()=>{setDatePreview(null);navigate(1);}}><ArrowRight size={16}/></button>
                {overview === null && (
                  <span className="week-badge">KW {weekNumber(start)}</span>
                )}
                <button className="today-button" onClick={today}>
                  Heute
                </button>
                <div className="calendar-workspace-links" aria-label="Ansichten">
                  <button type="button" className="calendar-workspace-link" data-view="journal" title="Tagebuch öffnen (T)" onClick={()=>{setJournalStartsInMood(false);setJournalDate(anchor);}}>Tagebuch</button>
                  <button type="button" className="calendar-workspace-link" data-view="mood" onClick={()=>{setJournalStartsInMood(true);setJournalDate(anchor);}}>Moodtracker</button>
                  <a className="calendar-workspace-link" data-view="board" href="/lifemap/board" title="Freie LifeMap öffnen">LifeMap</a>
                </div>
              </div>
            <CalendarTabs onCreate={(id,color,suggestions)=>{
              notesBeforeCreation.current=notesPosition==="open";
              setNewSlot({day:dateKey(new Date()),time:"",category:{id,color,suggestions}});
              setNewOpen(true);
            }} onAdd={(title,id,color)=>{
              const entry=parseQuadrant(title);
              return inboxAdd(entry.title,withQuadrant(["h:day",`c:${id}`],entry.quadrant),"",color);
            }} renderFeature={(id,close)=><LifeInbox key={id} featureTab={id} todos={state.todos} events={state.events}
              anchor={anchor} onAdd={inboxAdd} onOpen={(taskId)=>{close();setSelected(taskId);}} onPriority={()=>{}}/>}/>
              </div>
              <CalendarSearch inputRef={searchRef} query={query} onQuery={setQuery}
                todos={state.todos} events={state.events} connections={state.connections}
                onOpen={(result:CalendarSearchResult)=>{
                  setQuery("");
                  if(result.day){
                    setAnchor(result.day);setMobileDay(result.day);setDatePreview(null);setOverview(null);
                    const source=result.event?.connectionId ?? "lifemap";
                    if(hiddenCalendars.includes(source))toggleCalendar(source);
                    window.setTimeout(()=>{
                      const entry=Array.from(document.querySelectorAll<HTMLElement>("[data-calendar-task],[data-calendar-event]"))
                        .find(node=>node.dataset.calendarTask===result.id || node.dataset.calendarEvent===result.id);
                      entry?.scrollIntoView({block:"center"});
                    },0);
                  }
                  if(result.event){setCalendarDeleteOnly(false);setCalendarEventEdit(result.event);}
                  else {setEditGroup([result.id]);openCalendarTask(result.id);}
                }}/>
              <button type="button" className="today-button zone-mode-toggle" aria-pressed={zoneMode} title="Zonenmodus (Z)" onClick={toggleZones}>Zonen</button>
              <span className="save-indicator" aria-live="polite">
                {busy ? "Speichert …" : ""}
              </span>
            </div>
            <nav className="mobile-tabs">
              {days.map((day, i) => (
                <MobileDay
                  key={dateKey(day)}
                  day={dateKey(day)}
                  active={dateKey(day) === mobileDay}
                  onClick={() => {
                    setMobileDay(dateKey(day));
                                  }}
                >
                  {DAYS[i].slice(0, 2)}
                  <b>{day.getDate()}</b>
                </MobileDay>
              ))}
            </nav>
            {error ? (
              <div className="load-error">
                {error}
                <button onClick={load}>Erneut versuchen</button>
              </div>
            ) : loading ? (
              <div className="loading">
                <Loader2 className="spin" />
                Deine Woche wird geladen …
              </div>
            ) : overview === "month" || overview === "year" ? (
              <>
              {calendarFilters}
              <CalendarOverview
                moods={moodView?notebookMoods:undefined}
                onEventAttend={event=>void setImportedOptional(event,false)}
                onToggle={toggle}
                large
                onExtend={extendAcross}
                onCreate={(day,pointer) => {
                                notesBeforeCreation.current=notesPosition==="open"||notesClickCandidate.current;
                  notesClickCandidate.current=false;
                  setNewSlot({ day, time: "", drawn: false, pointer });
                  setNewOpen(true);
                }}
                onOpen={(id) => {
                  setEditGroup([id]);
                  openCalendarTask(id);
                }}
                period={`${overview}:${overview === "year" ? anchor.slice(0, 4) + "-01-01" : anchor.slice(0, 7) + "-01"}`}
                todos={calendarTodos}
                events={calendarEvents}
                connections={state.connections}
                onPick={(day) => {
                  setPasteTarget({ day, time: "" });
                  setAnchor(day);
                  setMobileDay(day);
                  setOverview(null);
                }}
                onNavigatePeriod={(period) => {
                  setAnchor(period.anchor);
                  setMobileDay(period.anchor);
                  setOverview(period.view);
                }}
              />
              </>
            ) : (
              <Timeline
                calendarFilters={calendarFilters}
                zoneMode={zoneMode}
                zones={zones}
                onZoneEdit={setZoneEdit}
                onZoneDelete={async(zone)=>{try{const result=await api("/api/zones",{action:"delete",id:zone.id});setZones(result.zones);setZoneEdit(current=>current?.id===zone.id?null:current);}catch(error){handleError(error);throw error;}}}
                days={overview==="day"?[parseDate(anchor)]:days}
                mobileDay={mobileDay}
                todos={calendarTodos}
                events={calendarEvents}
                colors={Object.fromEntries(
                  state.connections.map((c) => [c.id, c.color]),
                )}
                selected={picked}
                selectionMode={selectionMode}
                selectedIds={selectedIds}
                onSelection={(ids) => {
                  setSelectedIds(ids);
                  setPicked(ids[0] || null);
                  setSelectionMode(false);
                }}

                onOpen={(id) => {
                  setPasteTarget(null);
                  openCalendarTask(id);
                }}
                onToggle={toggle}
                onResize={reschedule}
                onExtend={async (todo, days) => {
                  try {
                    await mutate({
                      action: "createMany",
                      source: { ...todo, seriesId: todo.seriesId || todo.id },
                      todos: days.map((day) => ({
                        ...structuredClone(todo),
                        id: crypto.randomUUID(),
                        seriesId: todo.seriesId || todo.id,
                        plannedDate: day,
                        done: false,
                        createdAt: new Date().toISOString(),
                        subtasks: todo.subtasks.map((t) => ({
                          ...t,
                          id: crypto.randomUUID(),
                          done: false,
                        })),
                      })),
                    });
                    setToast({ text: `${days.length} Tageskopien erstellt` });
                  } catch (e) {
                    handleError(e);
                  }
                }}
                targetSlot={pasteTarget}
                onSelectSlot={(day, time) => {
                  setPasteTarget({ day, time });
                  setPicked(null);
                }}
                onDayOpen={setDayPanel}
                onJournalDay={setJournalDate}
                pendingCreation={newOpen ? newSlot?.preview : undefined}
                onCreate={(day, time, duration, days, drawn, preview, pointer) => {
                  if (zoneMode) {
                    const start=toMinutes(time);
                    setZoneEdit({id:crypto.randomUUID(),name:"",color:"#47866d",outline:false,start,
                      end:Math.min(1440,start+(duration || 60)),days:days?.length?days:[day],
                      repeat:"none",until:"",categories:[]});
                    setZoneMode(false);
                    return;
                  }
                                setPasteTarget({ day, time });
                  notesBeforeCreation.current=notesPosition==="open"||notesClickCandidate.current;
                  notesClickCandidate.current=false;
                  if(calendarClick.current)clearTimeout(calendarClick.current);
                  setSelected(null);
                  setCalendarEventEdit(null);
                  setNewSlot({ day, time, duration, days, drawn, preview, pointer });
                  setNewOpen(true);
                }}
                onEvent={setCalendarEventEdit}
                onEventAttend={event=>void setImportedOptional(event,false)}
                onEventSchedule={rescheduleImported}
                moods={moodView?notebookMoods:undefined}
                renderUnscheduled={(key) => (
                  <>
                    {moodView && notebookMoods[key] && <div className="calendar-week-mood" style={{"--mood-color":moodPresentation(notebookMoods[key]).color} as React.CSSProperties}>
                      <strong>{moodPresentation(notebookMoods[key]).label}</strong>
                      {notebookMoods[key].reason && <span>{notebookMoods[key].reason}</span>}
                    </div>}
                    {eventsFor(key)
                      .filter((e) => e.allDay)
                      .map((event) => (
                        <div key={event.id} className="optional-event-row" data-optional-event={event.optional || undefined}>
                        <button
                          className="calendar-event"
                          title={[importedEventDisplayTitle(event.title),"Ganztägig",futureAppointmentDistance(calendarEventStartDay(event))].filter(Boolean).join("\n")}
                          style={
                            {
                              "--event-color": eventPresentation(
                                event,
                                state.connections.find(
                                  (c) => c.id === event.connectionId,
                                )?.color,
                              ).color,
                            } as React.CSSProperties
                          }
                          data-calendar-event={event.id}
                          data-task-flag={eventFlag(event)}
                          data-task-id={event.id}
                        >
                          {importedEventDisplayTitle(event.title)}
                        </button>
                        {event.optional && <AttendanceCheck event={event} onAttend={item=>void setImportedOptional(item,false)}/>}
                        </div>
                      ))}
                    <TaskList id={key} todos={[]} onOpen={setSelected} onToggle={toggle}>
                    <DayNote day={key} onOpenNote={()=>{
                      openPeriodNote(key);
                    }} value={state.dayNotes[dayHeaderNoteKey(key)] ?? ""} registerSelection={registerNoteSelection}
                      onSave={content=>saveJournalNote(dayHeaderNoteKey(key),content)}/>
                    </TaskList>
                  </>
                )}
              />
            )}
            <div className="notepad-flow-marker" ref={notesFlowRef} aria-hidden="true"/>
            <section ref={notesPanelRef} tabIndex={-1} className={`calendar-bottom-notes notes-${visibleNotesPosition}`}
              data-shortcut-raised={notesShortcutRaised || undefined} aria-label="Kalendernotizen" inert={visibleNotesPosition==="closing"}
              onAnimationEnd={(event)=>{
                if(event.target===event.currentTarget && event.animationName==="notes-slide-out")
                  setNotesPosition((position)=>position==="closing"?"below":position);
              }}>
              <div className="notebook-workspace notebook-columns-workspace">
              <NotebookNavigation
                selectionMode={selectionMode} selectedNotes={selectedNotes}
                onSelectNote={key=>setSelectedIds(current=>current.includes(`note-tab:${key}`)?current.filter(item=>item!==`note-tab:${key}`):[...current,`note-tab:${key}`])}
                onMoveNotes={(keys,before)=>setNoteTabs(current=>{const next=current.filter(key=>!keys.includes(key));const index=next.indexOf(before);next.splice(index<0?next.length:index,0,...keys);return next;})}
                values={state.dayNotes} titles={notebookLayouts} onRename={(key,title)=>changeNotebookLayout(key,{...weeklyNotebookLayout(key,notebookLayouts[key],sharedWeeklyLayout),title},false)} pinned={notebookHome} tabs={visibleNoteTabs} active={plannerNoteKey}
                map={notebookMap} setMap={setNotebookMap}
                onOpen={(key)=>{
                  openNote(key);
                  if(visibleNotesPosition==="below" && !notesPanelRef.current?.closest("main")?.scrollTop)toggleNotes();
                }} onClose={closeNote} onSettings={setNotebookSettings}
                onCreate={(folder="root")=>{void (async()=>{
                  const date=`note:${folder}:${crypto.randomUUID()}`;
                  const content="";
                  await api("/api/notes",{date,content});
                  setState((current)=>({...current,dayNotes:{...current.dayNotes,[date]:content}}));
                  openNote(date);
                  setFreshNote(date);
                  setNotesPosition("open");
                })().catch(handleError);}}
              />
              {!notebookMap && (currentNotebookLayout.kind==="journal" ?
                <div className="notebook-journal-slot note-text-column">
                  {(!journalDate || notesShortcutRaised) && renderJournal(notebookJournalDate ?? anchor,true)}
                </div> : <NotebookColumns key={plannerNoteKey} layout={currentNotebookLayout}
                onChange={next=>changeNotebookLayout(plannerNoteKey,next)}
                onSettings={setColumnSettings}
                headingSelection={column=>{
                  const key=notebookColumnKey(plannerNoteKey,column.id);
                  return notebookHeadingSelectionId(key,state.dayNotes[key] || "",column.title);
                }}
                heading={column=>notebookColumnHeading(state.dayNotes[notebookColumnKey(plannerNoteKey,column.id)] || "",column.title)}
                onHeading={(column,title)=>emitNotebookChange([notebookColumnKey(plannerNoteKey,column.id)],"heading",title)}
                onAddRow={column=>setNotebookRowColumn(column.id)}
                onJournal={automaticWeek ? index=>setJournalDate(notebookWeekDay(index)) : undefined}
                renderLesson={(column,index)=>{
                  if(!notebookFeatures(currentNotebookLayout,column).lessons)return null;
                  const day=notebookWeekDay(index);
                  const key=notebookColumnKey(plannerNoteKey,column.id);
                  const lines=readNoteLines(state.dayNotes[key] || "");
                  const indexOfLesson=lines.findIndex(line=>line.lesson?.date===day);
                  const lesson=lines[indexOfLesson]?.lesson?.text || "";
                  return <textarea data-task-id={lesson ? legacyNoteTodoId(key,indexOfLesson):undefined} className="notebook-lesson-input" rows={2} key={lesson} placeholder="Lektion …" aria-label="Lektion"
                    defaultValue={lesson} maxLength={600} onBlur={event=>{
                      const text=event.target.value.trim();if(text!==lesson)emitNotebookChange([key],"lesson",{date:day,text});
                    }}/>;
                }}
                onRemove={async (column,remaining)=>{
                  const key=notebookColumnKey(plannerNoteKey,column.id);
                  if(state.todos.some(todo=>todo.tags.includes("stored") && todo.tags.includes(parkedNoteTag(key)))) {
                    setToast({text:"Verschiebe zuerst die Kalenderaufgaben aus dieser Spalte."});
                    return;
                  }
                  changeNotebookLayout(plannerNoteKey,{...currentNotebookLayout,columns:remaining});
                }}
                render={(column,index)=>{
                  const key=notebookColumnKey(plannerNoteKey,column.id);
                  return <InboxNotes key={key}
                    label={notebookTitle(plannerNoteKey,state.dayNotes[plannerNoteKey] || "")}
                    titled={column.id==="main" && !!notebookFolder(plannerNoteKey)}
                    focusTitle={column.id==="main" && freshNote===plannerNoteKey}
                    noteDate={key}
                    tasks={state.todos}
                    onTaskOpen={openNoteTask}
                    preferences={notePreferences}
                    todoMode={notebookFeatures(currentNotebookLayout,column).todo}
                    rows={currentNotebookLayout.rows}
                    columnHeader={{legacyTitle:column.title,showHint:index===0}}
                    onFocusColumn={()=>{lastNotebookColumn.current[plannerNoteKey]=column.id;}}
                    registerStore={column.id==="main" ? (store)=>{noteStore.current=store;} : undefined}
                    registerLegacyDelete={remove=>registerNoteSelection(key,remove)}
                    registerChecklist={source=>{if(source)checklistSources.current.set(key,source);else checklistSources.current.delete(key);}}
                    onMoveChecklist={(ids,target)=>void moveChecklist(ids,target)}
                    value={state.dayNotes[key] || ""}
                    onSave={async(content)=>{
                      await api("/api/notes",{date:key,content});
                      setState(current=>({...current,dayNotes:{...current.dayNotes,[key]:content}}));
                    }}
                  />;
                }}
                footer={<>
              <label className="note-upload notebook-shared-upload"><Paperclip size={14}/> Datei anhängen
                <input type="file" multiple disabled={!currentNotebookLayout.columns.length} aria-label="Datei an Notepad anhängen" onChange={event=>{
                  const files=Array.from(event.target.files || []);
                  if(!files.length)return;
                  const targetDay=noteToday;
                  const dayIndex=(parseDate(targetDay).getDay()+6)%7;
                  const dayColumn=automaticWeek && currentNotebookLayout.columns.find(column=>column.weekday===dayIndex && notebookFeatures(currentNotebookLayout,column).weekdays);
                  const id=dayColumn ? dayColumn.id : lastNotebookColumn.current[plannerNoteKey];
                  const column=currentNotebookLayout.columns.find(item=>item.id===id) ?? currentNotebookLayout.columns[0];
                  if(column)window.dispatchEvent(new CustomEvent("lifemap-notebook-upload",{detail:{key:notebookColumnKey(plannerNoteKey,column.id),files}}));
                  event.target.value="";
                }}/>
              </label>
              {weeklyReviewAvailable && <button type="button" className="secondary-button notebook-week-review"
                onClick={()=>window.dispatchEvent(new CustomEvent("lifemap-review",{detail:{anchor:reviewWeek,kind:"week"}}))}>
                <Sparkles size={14}/> Wochenrückblick
              </button>}
              {activeNotebookPeriod && <div className="notebook-week-navigation" aria-label={`Notizzeitraum · ${notebookPeriodLabels[activeNotebookPeriod]}`}>
                <button type="button" aria-label="Vorheriger Notizzeitraum" title="Vorheriger Notizzeitraum" onClick={()=>stepActiveNote(-1)}><ArrowLeft size={14}/></button>
                <button type="button" aria-label="Nächster Notizzeitraum" title="Nächster Notizzeitraum" onClick={()=>stepActiveNote(1)}><ArrowRight size={14}/></button>
              </div>}
              {notebookFeatures(currentNotebookLayout).todo && state.todos.some(todo=>waitingNoteTodo(todo,noteToday) && !todo.done) &&
                <details className="notebook-previous-todos">
                  <summary>Bisherige To-dos</summary>
                  {state.todos.filter(todo=>waitingNoteTodo(todo,noteToday) && !todo.done).map(todo=>
                    <div className="note-line" key={todo.id}>
                      <input type="checkbox" aria-label={`${todo.title} abhaken`} checked={false} onChange={()=>void toggle(todo)}/>
                      <button type="button" onClick={()=>openCalendarTask(todo.id)}>{todo.title}</button>
                    </div>)}
                </details>}
              <button type="button" className="secondary-button" aria-label="Tab-Einstellungen" onClick={()=>setNotebookSettings(plannerNoteKey)}><Settings2 size={15}/></button>
              <button type="button" className="secondary-button auto-plan-button" disabled={autoPlanning}
                onClick={async()=>{
                  setAutoPlanning(true);setAutoPlanError("");
                  try{await autoPlanNotes();}catch(error){setAutoPlanError((error as Error).message);}finally{setAutoPlanning(false);}
                }}><CalendarClock size={16}/>{autoPlanning?"Wird eingeplant …":"Auto planen"}</button>
              <form
                className="planning-bar"
                onSubmit={(e) => {
                  e.preventDefault();
                  setPlanning(true);
                }}
              >
                <Sparkles size={15} />
                <input
                  aria-label={`${overview === "year" ? "Jahr" : overview === "month" ? "Monat" : "Woche"} mit KI planen`}
                  placeholder={`${overview === "year" ? "Jahr" : overview === "month" ? "Monat" : "Woche"} planen, Ziele besprechen …`}
                  value={planningInput}
                  onChange={(e) => setPlanningInput(e.target.value)}
                />
                <button type="submit" aria-label="KI-Planung öffnen">
                  <ArrowRight size={14} />
                </button>
              </form>
                </>}
              />)}
              </div>
              {!notebookMap && autoPlanError && <p role="alert">{autoPlanError}</p>}
            </section>
          </main>
        </div>
        <DragOverlay style={{pointerEvents:"none"}} dropAnimation={null} modifiers={[(args)=>{
          const {active,over,activeNodeRect,activatorEvent,transform}=args;
          if(!active || !over || !activeNodeRect || over.data.current?.kind!=="timegrid")return transform;
          const grid=document.querySelector<HTMLElement>(`[data-day-grid="${over.data.current.day}"]`);
          if(!grid)return transform;
          const rect=grid.getBoundingClientRect(), scale=Number(grid.dataset.minuteHeight)||.55;
          const {time}=scheduleAt(dragStartMinute(active,activatorEvent,transform,rect.top,scale));
          const minute=toMinutes(time);
          const anchor=rect.left+3-activeNodeRect.left;
          const x=active.data.current?.timed ? anchor+7*Math.tanh((transform.x-anchor)/24) : anchor;
          return {...transform,x,y:rect.top+(minute<360?1080:gridMinute(minute))*scale-activeNodeRect.top};
        }]}>
          {calendarDragPreview ? <div className="calendar-drag-copy timed-drag-group" inert
            ref={node=>{
              if(!node)return;
              if(calendarDragPreview.parentNode!==node)node.replaceChildren(calendarDragPreview);
              const caption=calendarDragPreview.querySelector<HTMLElement>(".calendar-time-caption");
              if(caption){
                caption.toggleAttribute("data-changing",!!calendarDragSlot);
                caption.textContent=calendarDragSlot && shownImportedDrag ? importedAppointmentTimeLabel(shownImportedDrag) :
                  calendarDragSlot && dragged ? appointmentTimeLabel(calendarDragSlot.time,Math.max(15,dragged.duration || 60)) :
                  caption.dataset.originalCaption ?? "";
              }
            }} /> : dragged ? (
            <div
              className={`task-drag-group${timedDrag?" timed-drag-group":""}`}
              data-active-task-drag
              aria-label="Gezogene Aufgaben"
            >
              {shownDragTasks.map((todo) => (
                <div
                  key={todo.id}
                  className={`drag-group-item color-${todo.color || "green"}`}
                  style={taskColorStyle(todo.color)}
                >
                  {timedDrag && todo.time && <span className="calendar-time-caption" data-changing={!!calendarDragSlot || undefined}>{appointmentTimeLabel(todo.time,todo.duration || 60)}</span>}
                  <CategoryIcon id={todo.tags.find((tag)=>tag.startsWith("c:"))?.slice(2) || "todo"} size={14} /><span>{todo.title}</span>
                </div>
              ))}
            </div>
          ) : draggedImported && <div className="task-drag-group timed-drag-group imported-drag-group">
            <div className="drag-group-item" style={{"--event-color":eventPresentation(draggedImported,
              state.connections.find(c=>c.id===draggedImported.connectionId)?.color).color} as React.CSSProperties}>
              <span className="calendar-time-caption" data-changing={!!calendarDragSlot || undefined}>{importedAppointmentTimeLabel(shownImportedDrag ?? draggedImported)}</span>
              <span>{importedEventDisplayTitle(draggedImported.title)}</span>
            </div>
          </div>}
        </DragOverlay>
        {dayPanel && (
          <DayPanel
            day={dayPanel}
            registerSelection={registerNoteSelection}
            onExtend={extendAcross}
            state={state}
            onClose={() => {
              setDayPanel(null);
            }}
            onOpen={(id) => {
              setDayPanel(null);
              setSelected(id);
              setPicked(id);
            }}
            onAdd={(title) => add(title, periodRange(dayPanel)!.start)}
            onDay={(day) => {
              setAnchor(day);
              setMobileDay(day);
              setDayPanel(null);
              setOverview(null);
            }}
            onNote={async (content) => {
              await api("/api/notes", { date: dayPanel, content });
              setState((s) => ({
                ...s,
                dayNotes: { ...s.dayNotes, [dayPanel]: content },
              }));
            }}
            onConnected={() => setState((s) => ({ ...s, aiAvailable: true }))}
          />
        )}
        <PeriodReview
          state={state}
          ready={!loading}
          onArchive={week=>setArchivedReviews(items=>items.includes(week)?items:[...items,week])}
          onAdd={async (title, day, tags, color) => {
            const parsed = parseAppointmentInput(title, day);
            const task = {
              ...newTodo(
                parsed.title || title,
                parsed.plannedDate || day,
                state.todos.length + 1,
              ),
              time: parsed.time || "",
              duration: parsed.duration ?? (parsed.time ? 60 : null),
              location: parsed.location || "",
              description: parsed.description,
              tags,
              color: color || "green",
            };
            await mutate({ action: "save", todo: task });
          }}
        />
      </DndContext>
      {planning && (
        <AiPlanner
          start={
            overview === "year"
              ? anchor.slice(0, 4) + "-01-01"
              : overview === "month"
                ? anchor.slice(0, 7) + "-01"
                : dateKey(start)
          }
          period={overview === "month" || overview === "year" ? overview : "week"}
          initialMessage={planningInput}
          available={state.aiAvailable}
          onConnected={() => setState((s) => ({ ...s, aiAvailable: true }))}
          onAccepted={(todos) => {
            remember(state.todos, todos);
            setState((s) => ({ ...s, todos }));
          }}
          onClose={() => {
            setPlanning(false);
          }}
        />
      )}
      {current && (
        <Detail
          editSchedule={editGroup.includes(current.id)}
          groupCount={editGroup.length}
          key={current.id}
          onNavigate={(key) => navigateTask(current.id, key, true)}
          todo={current}
          pointer={detailPointer?.id===current.id?detailPointer.point:undefined}
          onClose={() => {
            setSelected(null);
            setEditGroup([]);
            setDetailPointer(null);
          }}
          onSave={async (draft, imported, recurrence) => {
            if (imported) {
              const tasks = screenshotTasks(
                draft,
                imported,
                () => crypto.randomUUID(),
                true,
              );
              await batchUpdate(tasks);
              if (tasks.length > 1)
                setToast({
                  text: `${tasks.length} Screenshot-Termine gespeichert`,
                });
              return;
            }
            if(recurrence && draft.plannedDate){
              const seriesId=draft.seriesId || draft.id;
              const existing=new Set(state.todos.filter((task)=>task.seriesId===seriesId).map((task)=>task.plannedDate));
              const dates=repeatDates(draft.plannedDate,recurrence.days,recurrence.weeks,recurrence.interval).filter((day)=>!existing.has(day));
              const source={...draft,seriesId};
              if(!dates.length){await save(source);return;}
              if(draft.seriesId && changedTaskFields(current,draft).length)await save(source);
              const todos=dates.map((day)=>({...source,id:crypto.randomUUID(),plannedDate:day,
                subtasks:source.subtasks.map((item)=>({...item,id:crypto.randomUUID()})),
              }));
              await mutate({action:"createMany",source,todos},false);
              return;
            }
            if (editGroup.length > 1 && editGroup.includes(draft.id)) {
              await batchUpdate(
                state.todos
                  .filter((t) => editGroup.includes(t.id))
                  .map((t) => ({
                    ...t,
                    title: draft.title,
                    description: draft.description,
                    notes: draft.notes,
                    color: draft.color,
                    priority: draft.priority,
                    time: draft.time,
                    duration: draft.time ? draft.duration || 60 : null,
                    reminder: draft.reminder,
                    reminderMinutes: draft.reminderMinutes,
                  })),
              );
            } else await save(draft.plannedDate && draft.tags.includes("stored") ? restoreParkedTask(draft,draft.plannedDate,{
              day:draft.plannedDate,time:draft.time,duration:draft.duration,
            }) : draft);
          }}
          onDelete={() => remove(current)}
          aiAvailable={state.aiAvailable}
          onAiConnected={() => setState((s) => ({ ...s, aiAvailable: true }))}
          onError={handleError}
        />
      )}
      {newOpen && (
        <Detail
          isNew
          pointer={newSlot?.pointer}
          titleSuggestions={newSlot?.category?.suggestions}
          preserveCalendarSlot={!!newSlot && !newSlot.category}
          useSuggestedDuration={!!newSlot?.pointer && !newSlot.drawn}
          showSchedule={!newSlot?.drawn}
          pauseMode={!!newSlot?.drawn}
          todo={{
            ...newTodo("", newSlot?.day || null, state.todos.length + 1),
            reminder:reminders.defaultMinutes>0,
            reminderMinutes:reminders.defaultMinutes,
            ...(newSlot?.category ? {
              tags: plannerPeriodTags([`c:${newSlot.category.id}`,"auto:day"],"day",newSlot.day),
              color: newSlot.category.color,
            } : {}),
            time: newSlot?.time || "",
            duration: newSlot?.time ? newSlot.duration || 60 : null,
          }}
          onClose={() => {
            setNewOpen(false);
            setPicked(null);
            setSelectedIds([]);
            setPasteTarget(null);
          }}
          onDelete={() => setNewOpen(false)}
          aiAvailable={state.aiAvailable}
          onAiConnected={() => setState((s) => ({ ...s, aiAvailable: true }))}
          onError={handleError}
          onSave={async (draft, imported, recurrence, pause) => {
            if (imported) {
              const tasks = screenshotTasks(draft, imported, () =>
                crypto.randomUUID(),true,
              );
              await mutate({ action: "createMany", todos: planOnSave(tasks) });
              setToast({
                text:
                  tasks.length > 1
                    ? `${tasks.length} Screenshot-Termine erstellt`
                    : "Screenshot-Termin erstellt",
              });
              return;
            }
            if (pause) {
              const range = newSlot?.preview;
              if (!range) return;
              const importedEvent = state.events.find(event=>event.id===range.pauseTaskId);
              if (importedEvent) {
                const breaks = importedEventPause(importedEvent,range.days[0],range.time,range.duration);
                await api("/api/calendar-edit",{action:"event",id:importedEvent.connectionId,eventId:importedEvent.id,
                  scope:"event",details:{breaks}});
                await load();
              } else {
                const edits = pauseAppointment(state.todos, range.days, range.time, range.duration, range.pauseTaskId);
                await mutate({ action: "batch", changes: edits }, false);
              }
              setToast({text:"Pause eingefügt"});
              return;
            }
            const dates = recurrence && draft.plannedDate
              ? [draft.plannedDate,...repeatDates(draft.plannedDate,recurrence.days,recurrence.weeks,recurrence.interval)]
              : (newSlot?.days?.length || 0) > 1 ? newSlot!.days! : [draft.plannedDate];
            const todos = dates.map((day,index) => ({
              ...draft,
              id: index===0 ? draft.id : crypto.randomUUID(),
              seriesId: recurrence || dates.length > 1 ? draft.id : "",
              plannedDate: day,
              tags:dates.length>1?draft.tags.filter((tag)=>tag!=="auto:day"):draft.tags,
              subtasks: draft.subtasks.map((t) => ({
                ...t,
                id: crypto.randomUUID(),
              })),
            }));
            const planned=planOnSave(todos);
            await mutate({ action: "createMany", todos:planned });
            setToast({
              text:
                todos.length > 1
                  ? `${todos.length} Termine erstellt${planned.some((task)=>!task.time)?" · Einige bleiben ohne Uhrzeit":""}`
                  : planned[0].time ? "Aufgabe erstellt" : "Aufgabe erstellt · Kein freier Zeitraum gefunden",
            });
          }}
        />
      )}
      {journalDate && renderJournal(journalDate)}
      {notebookRowColumn && <NotebookAddRow onClose={()=>setNotebookRowColumn(null)} onSave={(name,all)=>{
        const columns=all?currentNotebookLayout.columns:currentNotebookLayout.columns.filter(column=>column.id===notebookRowColumn);
        emitNotebookChange(columns.map(column=>notebookColumnKey(plannerNoteKey,column.id)),"row",name);
        setNotebookRowColumn(null);
      }}/>}
      {columnSettings && <NotebookTabSettings key={columnSettings.id}
        title={columnSettings.title || "Spalteneinstellungen"}
        column={columnSettings}
        value={currentNotebookLayout}
        onSave={layout=>{changeNotebookLayout(plannerNoteKey,layout);setColumnSettings(null);}}
        weeklySettings={automaticWeek}
        onClose={()=>setColumnSettings(null)}
      />}
      {notebookSettings && <NotebookTabSettings key={notebookSettings}
        title={notebookLayouts[notebookSettings]?.title || notebookTitle(notebookSettings,state.dayNotes[notebookSettings] || "")}
        value={weeklyNotebookLayout(notebookSettings,notebookLayouts[notebookSettings],sharedWeeklyLayout)}
        weeklySettings={notebookSettings.startsWith("week:")}
        period={notebookPeriodOf(notebookSettings)}
        onSave={(layout,period)=>{
          const previous=notebookPeriodOf(notebookSettings);
          if(period && period!==previous)openPeriodNote(notebookPeriodKey(period,anchor));
          else changeNotebookLayout(notebookSettings,layout);
          setNotebookSettings(null);
        }}
        onClose={()=>setNotebookSettings(null)}
        onGeneral={()=>{setNotebookSettings(null);setNoteSettingsOpen(true);}}
        templates={notebookTemplates}
        onSaveTemplate={(name,layout)=>setNotebookTemplates(current=>[...current,{id:crypto.randomUUID(),name,layout}])}
        onDeleteTemplate={id=>setNotebookTemplates(current=>current.filter(item=>item.id!==id))}
        onDeleteNote={notebookFolder(notebookSettings) ? async()=>{
          try{
            const keys=[notebookSettings,...Object.keys(state.dayNotes).filter(key=>notebookColumnParent(key)===notebookSettings)];
            if(state.todos.some(todo=>todo.tags.includes("stored") && keys.some(key=>todo.tags.includes(parkedNoteTag(key))))){
              setToast({text:"Verschiebe zuerst die Kalenderaufgaben aus dieser Notiz."});return;
            }
            await Promise.all(keys.map(key=>saveJournalNote(key,"")));
            closeNote(notebookSettings);setNotebookSettings(null);
          }catch(error){handleError(error);}
        } : undefined}
      />}
      {noteSettingsOpen && <NoteSettings value={notePreferences} onSave={saveNotePreferences} onClose={()=>setNoteSettingsOpen(false)}/>}
      {zoneEdit && <ZoneEditor key={zoneEdit.id} zone={zoneEdit} existing={zones.some((zone)=>zone.id===zoneEdit.id)}
        onClose={()=>setZoneEdit(null)}
        onSave={async(zone)=>setZones((await api("/api/zones",{action:"save",zone})).zones)}
        onDelete={async()=>setZones((await api("/api/zones",{action:"delete",id:zoneEdit.id})).zones)}/>}
      {calendarSettings && <CalendarOptions key={calendarSettings.id} connection={calendarSettings} anchor={lastCalendarClick.current}
        onRefresh={async()=>{await Promise.all([load(),refreshNative()]);}} onClose={()=>setCalendarSettingsId(null)}/>}
      {calendarEventEdit && <CalendarEventEditor key={`${calendarEventEdit.id}:${calendarDeleteOnly}:${calendarScheduleDraft?.id ?? ""}`} event={calendarEventEdit} deleteOnly={calendarDeleteOnly} getAnchor={()=>lastCalendarClick.current}
        pendingSchedule={calendarScheduleDraft?.id===calendarEventEdit.id?calendarScheduleDraft.schedule:undefined}
        matchesWeekday={hasMatchingCalendarWeekday(state.events,calendarEventEdit,calendarTimeZone)} timeZone={calendarTimeZone}
        connection={state.connections.find((c)=>c.id===calendarEventEdit.connectionId)}
        onRefresh={async()=>{await load();setSelectedIds([]);setPicked(null);}} onClose={()=>{setCalendarEventEdit(null);setCalendarDeleteOnly(false);setCalendarScheduleDraft(null);}}/>}
      {settings && (
        <Settings
          privateAccount={privateAccount}
          reminders={reminders}
          state={state}
          shortcutHints={shortcutHints}
          onClose={() => {
            setSettings(false);
          }}
          onRefresh={load}
          onError={handleError}
          accent={accent}
          onAccent={(v) => {
            const previous = accent;
            const apply = async (value: string) => {
              setAccent(value);
              document.documentElement.dataset.accent = value;
              localStorage.setItem("raum-accent", value);
            };
            void apply(v);
            record({ undo: () => apply(previous), redo: () => apply(v) });
          }}
        />
      )}
      {seriesQuestion && <AppointmentScopeDialog title={seriesQuestion.title} anchor={seriesQuestion.anchor}
        deleting={seriesQuestion.deleting} allLabel="Alle wiederholten Termine"
        oneLabel={seriesQuestion.multiple ? "Nur ausgewählte Termine" : undefined}
        onChoose={all=>{seriesQuestion.resolve(all);setSeriesQuestion(null);}}
        onClose={()=>{seriesQuestion.resolve(null);setSeriesQuestion(null);}}/>}
      {deleteSeries && <AppointmentScopeDialog title={deleteSeries.todo.title} anchor={deleteSeries.anchor}
        deleting allLabel="Alle wiederholten Termine" onClose={()=>setDeleteSeries(null)}
        onChoose={async all=>{
          const id=deleteSeries.todo.id;
          await mutate(all ? {action:"deleteSeries",id,scope:"all"} : {action:"delete",id},false);
          setDeleteSeries(null);
          setSelected(null);
        }}/>}
      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          <span>
            {toast.text}
            {toast.detail && (
              <small className="toast-detail">{toast.detail}</small>
            )}
          </span>
          {historyCount > 0 && (
            <button
              onClick={async () => {
                try {
                  await undoLast();
                  setToast({ text: "Änderung rückgängig gemacht" });
                } catch (e) {
                  handleError(e);
                }
              }}
            >
              <Undo2 size={14} />
              Rückgängig
            </button>
          )}
          <IconButton title="Hinweis schließen" onClick={() => setToast(null)}>
            <X size={14} />
          </IconButton>
        </div>
      )}
    </div>
  );
}
const notebookSwatches = ["#ffffff","#e3efe5","#e4edfb","#f9efcb","#f3e7f8"];
function NotebookTabSettings({title,value,column,period,onSave,onClose,onGeneral,templates=[],onSaveTemplate,onDeleteTemplate,onDeleteNote,weeklySettings=false}: {
  title:string; value:NotebookLayout; column?:NotebookColumn; period?:NotebookPeriod;
  onSave:(layout:NotebookLayout,period?:NotebookPeriod)=>void; onClose:()=>void; onGeneral?:()=>void;
  templates?:NotebookTemplate[];
  onSaveTemplate?:(name:string,layout:NotebookLayout)=>void;
  onDeleteTemplate?:(id:string)=>void;
  onDeleteNote?:()=>void;
  weeklySettings?:boolean;
}) {
  const [confirmDelete,setConfirmDelete]=useState(false);
  const [templateName,setTemplateName]=useState<string|null>(null);
  const [templateMenu,setTemplateMenu]=useState<string|null>(null);
  const [draft,setDraft]=useState(() => ({
    ...value, rows:value.rows ?? 0, features:notebookFeatures(value,column),
    color:column?.color ?? value.color, design:column?.design ?? value.design,
  }));
  const [count,setCount]=useState(String(value.columns.length));
  const [weekday,setWeekday]=useState(column?.weekday);
  const [tabPeriod,setTabPeriod]=useState(period);
  const switchingPeriod=!!tabPeriod && tabPeriod!==period;
  const minimumColumns=weeklySettings ? 0 : draft.features.weekdays ? 7 : 1;
  useDialog(true,"notebook-tab-settings");
  function resolvedLayout():NotebookLayout {
    const total=Math.max(minimumColumns,Math.min(Math.max(50,value.columns.length),count==="" ? draft.columns.length : Math.floor(Number(count))));
    return {...draft,columns:addNotebookColumns(draft.columns.slice(0,total),total)};
  }
  return <div className="modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}>
    <form className="modal notebook-tab-settings" role="dialog" aria-modal="true" aria-label="Tab-Einstellungen"
      onKeyDown={event=>{if(event.key==="Escape"){event.stopPropagation();onClose();}}}
      onSubmit={event=>{
        event.preventDefault();
        if(column){
          onSave({...value,columns:value.columns.map(item=>item.id===column.id
            ? {...item,features:draft.features,color:draft.color,design:draft.design,weekday} : item)});
          return;
        }
        onSave(resolvedLayout(),tabPeriod);
      }}>
      <h2>{weeklySettings && !column?"Layout für alle Wochentabs":title}</h2>
      {!column && <label>Tabtyp<select value={tabPeriod ?? ""} onChange={event=>setTabPeriod(notebookPeriods.find(type=>type===event.target.value))}>
        {!period && <option value="">{value.kind==="journal"?"Tagebuch":"Notiz"}</option>}
        {notebookPeriods.map(type=><option key={type} value={type}>{notebookPeriodLabels[type]}</option>)}
      </select></label>}
      {!switchingPeriod && !column && !weeklySettings && !period && <label className="notebook-journal-kind">
        <input type="checkbox" checked={draft.kind==="journal"} onChange={event=>setDraft({
          ...draft,kind:event.target.checked?"journal":value.kind==="journal"?"note":value.kind,
        })}/> Tagebuch
      </label>}
      {!switchingPeriod && draft.kind!=="journal" && <>
      <fieldset className="notebook-feature-options">
        <legend>Funktionen</legend>
        {templates.map(template=><span className="notebook-template-option" key={template.id}>
          <label onContextMenu={event=>{event.preventDefault();setTemplateMenu(template.id);}}>
            <input type="checkbox" checked={false} onChange={()=>{
              const next=applyNotebookTemplate({...value,columns:draft.columns},template.layout);
              setDraft({...next, rows:next.rows ?? 0, features:notebookFeatures(next)});
              setCount(String(next.columns.length));
            }}/>{template.name}
          </label>
          {templateMenu===template.id && <button type="button" onClick={()=>{onDeleteTemplate?.(template.id);setTemplateMenu(null);}}>Vorlage löschen</button>}
        </span>)}
        <label><input type="checkbox" checked={draft.features.todo}
          onChange={event=>setDraft({...draft,features:{...draft.features,todo:event.target.checked}})}/> To-do-Kästchen</label>
        <label><input type="checkbox" checked={draft.features.weekdays}
          onChange={event=>{
            const weekdays=event.target.checked;
            setDraft({...draft,features:{...draft.features,weekdays,mood:weekdays && draft.features.mood,lessons:weekdays && draft.features.lessons},view:weekdays && !draft.view?"week":draft.view});
            if(!column && !weeklySettings && weekdays && Number(count)<7)setCount("7");
          }}/> Wochentage</label>
        {draft.features.weekdays && weeklySettings && column && <label>Wochentag
          <select value={weekday ?? ""} onChange={event=>setWeekday(event.target.value==="" ? undefined : Number(event.target.value))}>
            <option value="">Kein Wochentag</option>
            {["Montag","Dienstag","Mittwoch","Donnerstag","Freitag","Samstag","Sonntag"].map((day,index)=>
              <option key={day} value={index} disabled={value.columns.some(item=>item.id!==column.id && item.weekday===index)}>{day}</option>)}
          </select>
        </label>}
        {draft.features.weekdays && <>
          <label><input type="checkbox" checked={draft.features.lessons}
            onChange={event=>setDraft({...draft,features:{...draft.features,lessons:event.target.checked}})}/> Lektionen</label>
        </>}
      </fieldset>
      {!column && <>
      <label>Spalten<input type="number" value={count} min={minimumColumns} max={Math.max(50,value.columns.length)} onChange={event=>setCount(event.target.value)}/></label>
      <label>Zusätzliche Zeilen<input type="number" min={0} max={30} value={draft.rows}
        onChange={event=>setDraft({...draft,rows:Math.min(30,Math.max(0,Number(event.target.value)||0))})}/></label>
      </>}
      <label>Hintergrund<select value={draft.design} onChange={event=>setDraft({...draft,design:event.target.value as NotebookLayout["design"]})}>
        <option value="plain">Blanko</option><option value="lined">Liniert</option><option value="grid">Kariert</option>
      </select></label>
      <div className="notebook-tab-colors"><span>Farbe</span>
        <ColorSwatches name="notebook-background" presets={notebookSwatches} value={draft.color||"#ffffff"}
          onChange={event=>setDraft({...draft,color:event.target.value})}/>
      </div>
      </>}
      {!switchingPeriod && onSaveTemplate && (templateName===null ?
        <button type="button" className="secondary-button" onClick={()=>setTemplateName("")}>Als Vorlage speichern</button> :
        <div className="notebook-save-template">
          <input autoFocus value={templateName} placeholder="Name der Vorlage" aria-label="Name der Vorlage" maxLength={60}
            onChange={event=>setTemplateName(event.target.value)}
            onKeyDown={event=>{if(event.key==="Enter" && !event.nativeEvent.isComposing){
              event.preventDefault();
              if(templateName.trim()){onSaveTemplate(templateName.trim(),resolvedLayout());setTemplateName(null);}
            }}}/>
          <button type="button" disabled={!templateName.trim()} onClick={()=>{
            onSaveTemplate(templateName.trim(),resolvedLayout());setTemplateName(null);
          }}>Vorlage speichern</button>
        </div>)}
      {!switchingPeriod && onDeleteNote && <button type="button" className="secondary-button" onClick={()=>{
        if(confirmDelete)onDeleteNote();else setConfirmDelete(true);
      }}>{confirmDelete?"Notiz und Inhalt jetzt löschen":"Notiz löschen"}</button>}
      <div className="notebook-settings-actions">
        {onGeneral && <button type="button" className="secondary-button" onClick={onGeneral}>Allgemeine Einstellungen</button>}
        <button type="submit" className="primary-button">{switchingPeriod?"Öffnen":"Speichern"}</button>
      </div>
    </form>
  </div>;
}

function DayNote({day,value,onOpenNote,onSave,registerSelection}:{
  day:string;value:string;onOpenNote:()=>void;onSave:(text:string)=>Promise<void>;registerSelection:RegisterNotebookSelection;
}) {
  const {text,setText,flush,error}=useAutosaveText(value,onSave,`lifemap-day-header:${day}`);
  const field=useRef<HTMLTextAreaElement>(null);
  const selectionKey=dayHeaderNoteKey(day);
  useEffect(()=>{
    registerSelection(selectionKey,async()=>{
      setText("");
      if(!await flush()){setText(text);throw new Error("Die Tagesnotiz konnte nicht gelöscht werden.");}
      return {before:text,after:""};
    });
    return ()=>registerSelection(selectionKey,null);
  });
  return <div className="day-note" onClick={event=>{
    event.stopPropagation();
    if(event.target===event.currentTarget)field.current?.focus();
  }}>
    <button className="day-note-week" type="button" aria-label={`Tagesnotizen für ${day} öffnen`}
      title="Tagesnotizen im Notepad öffnen" onClick={event=>{event.stopPropagation();onOpenNote();}}><FileText size={13}/></button>
    <textarea ref={field} className="day-note-inline" rows={1} aria-label={`Kalendernotiz für ${day}`} value={text} data-task-id={text?legacyNoteTodoId(selectionKey,0):undefined}
      maxLength={400} onChange={event=>setText(event.target.value)} onBlur={()=>void flush()}
      onKeyDown={event=>{
        if(event.nativeEvent.isComposing || event.key!=="Enter" || event.shiftKey)return;
        event.preventDefault();event.stopPropagation();event.currentTarget.blur();
      }}/>
    {error && <span role="alert" className="day-note-error">{error}</span>}
  </div>;
}
function copyCalendarDragBlock(target: Element) {
  const block=target.closest<HTMLElement>("article.timed-task,article.imported-timed-event");
  if(!block)return null;
  const copy=block.cloneNode(true) as HTMLElement;
  const caption=copy.querySelector<HTMLElement>(".calendar-time-caption");
  if(caption)caption.dataset.originalCaption=caption.textContent ?? "";
  const computed=getComputedStyle(block);
  for(const property of ["background-color","color","border-top-color","border-right-color","border-bottom-color",
    "border-left-color","border-radius","box-shadow","outline","outline-offset","opacity"]) {
    copy.style.setProperty(property,computed.getPropertyValue(property));
  }
  if (copy.style.opacity === "0") copy.style.opacity = "1";
  copy.removeAttribute("data-task-id");
  copy.removeAttribute("data-calendar-event");
  copy.querySelectorAll("[id],[data-task-id],[data-calendar-task],[data-calendar-event]").forEach(node=>{
    for(const name of ["id","data-task-id","data-calendar-task","data-calendar-event"])node.removeAttribute(name);
  });
  Object.assign(copy.style,{top:"0",left:"0",width:"100%",height:"100%",margin:"0"});
  return copy;
}

function calendarDragSchedule({active,over,activatorEvent,delta}:Pick<DragMoveEvent,"active"|"over"|"activatorEvent"|"delta">,duration=60) {
  const target=over?.data.current;
  if(target?.kind!=="timegrid")return null;
  const day=target.day as string;
  const grid=document.querySelector<HTMLElement>(`[data-day-grid="${day}"]`);
  if(!grid)return null;
  return {day,...scheduleAt(dragStartMinute(active,activatorEvent,delta,grid.getBoundingClientRect().top,Number(grid.dataset.minuteHeight)||.55),duration)};
}

function Detail({
  isNew = false,
  pointer,
  titleSuggestions,
  preserveCalendarSlot = false,
  useSuggestedDuration = false,
  editSchedule = false,
  showSchedule = true,
  pauseMode = false,
  groupCount = 1,
  onNavigate,
  todo,
  onClose,
  onSave,
  onDelete,
  aiAvailable,
  onError,
  onAiConnected,
}: {
  isNew?: boolean;
  pointer?: CalendarPointer;
  titleSuggestions?: string[];
  preserveCalendarSlot?: boolean;
  useSuggestedDuration?: boolean;
  editSchedule?: boolean;
  showSchedule?: boolean;
  pauseMode?:boolean;
  groupCount?: number;
  onNavigate?: (key: string) => void;
  todo: Todo;
  onClose: () => void;
  onSave: (todo: Todo, imported?: ScreenshotEvent[], recurrence?: {days:number[];weeks:number;interval:number}, pause?:boolean) => Promise<void>;
  onDelete: () => void;
  onAiConnected: () => void;
  aiAvailable: boolean;
  onError: (e: unknown) => void;
}) {
  const panelRef = useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    const panel=panelRef.current;
    if(!panel || !pointer)return;
    const viewport=window.visualViewport;
    const update=()=>{
      const width=viewport?.width ?? window.innerWidth;
      const height=viewport?.height ?? window.innerHeight;
      const left=viewport?.offsetLeft ?? 0;
      const top=viewport?.offsetTop ?? 0;
      panel.style.setProperty("--detail-viewport-width",`${width}px`);
      panel.style.setProperty("--detail-viewport-height",`${height}px`);
      const rect=panel.getBoundingClientRect();
      const {x,y}=placeCalendarEditor({x:pointer.x-left,y:pointer.y-top},{width:rect.width,height:rect.height},{width,height});
      panel.style.setProperty("--detail-left",`${x+left}px`);
      panel.style.setProperty("--detail-top",`${y+top}px`);
    };
    const observer=new ResizeObserver(update);
    observer.observe(panel);
    window.addEventListener("resize",update);
    viewport?.addEventListener("resize",update);
    viewport?.addEventListener("scroll",update);
    update();
    return ()=>{
      observer.disconnect();
      window.removeEventListener("resize",update);
      viewport?.removeEventListener("resize",update);
      viewport?.removeEventListener("scroll",update);
    };
  },[pointer]);
  const closeTimer = useRef<number | null>(null);
  const [closing, setClosing] = useState(false);
  const [readingImage, setReadingImage] = useState(false);
  const [travelBusy, setTravelBusy] = useState(false);
  const [travelOpen, setTravelOpen] = useState(false);
  const travelRequest = useRef<AbortController | null>(null);
  const travelTimer = useRef<number | null>(null);
  useEffect(() => () => travelRequest.current?.abort(), []);
  const [travelOrigin, setTravelOrigin] = useState("");
  const [chosenOrigin, setChosenOrigin] = useState("");
  const [chosenDestination, setChosenDestination] = useState("");
  const [travelOptions, setTravelOptions] = useState<
    {
      mode: "bike" | "transit";
      before?: number;
      after?: number;
      label?: string;
      error?: string;
    }[]
  >([]);
  const [placeSuggestions, setPlaceSuggestions] = useState<PlaceProposal[]>([]);
  const [placeSearching, setPlaceSearching] = useState(false);
  const [placeSearchDone, setPlaceSearchDone] = useState(false);
  const placeRequest = useRef<AbortController | null>(null);
  useEffect(() => () => placeRequest.current?.abort(), []);
  const findPlace = async (title = draft.title, context = "") => {
    const queries = placeQueries(title, context, "Köln");
    if (!queries.length) return;
    placeRequest.current?.abort();
    const controller = new AbortController();
    placeRequest.current = controller;
    setPlaceSearching(true);
    setPlaceSearchDone(false);
    setPlaceSuggestions([]);
    try {
      const r = await fetch("/api/places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queries }),
        signal: controller.signal,
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      if (!controller.signal.aborted) {
        setPlaceSuggestions(data.proposals || []);
        setPlaceSearchDone(true);
      }
    } catch (e) {
      if (!controller.signal.aborted) onError(e);
    } finally {
      if (!controller.signal.aborted) setPlaceSearching(false);
    }
  };
  useEffect(() => {
    setTravelOrigin(localStorage.getItem("lifemap-travel-origin") || "");
  }, []);
  const imageRequest = useRef<AbortController | null>(null);
  useEffect(() => () => imageRequest.current?.abort(), []);
  const [draft, setDraft] = useState({
      ...todo,
      description: [todo.description, todo.notes].filter(Boolean).join("\n\n"),
      notes: "",
    }),
    [saving, setSaving] = useState(false),
    [chat, setChat] = useState(false),
    [saved, setSaved] = useState(false);
  const [templateRows,setTemplateRows]=useState<TaskTemplate[]>([]);
  const [templateLife,setTemplateLife]=useState<LifeState|null>(null);
  const [categoryQuery,setCategoryQuery]=useState("");
  const [categoryIndex,setCategoryIndex]=useState(0);
  const [titleIndex,setTitleIndex]=useState(-1);
  const [titleChoicesOpen,setTitleChoicesOpen]=useState(false);
  const [chosenTemplate,setChosenTemplate]=useState<string|null>(null);
  const [categoryOpen,setCategoryOpen]=useState(false);
  const [reminderOpen,setReminderOpen]=useState(false);
  useEffect(()=>{
    let live=true;
    void Promise.all([fetch("/api/task-templates?source=appointments").then(r=>r.ok?r.json():[]),fetch("/api/life").then(r=>r.ok?r.json():null)])
      .then(([rows,life])=>{if(live){setTemplateRows(rows);setTemplateLife(life);}}).catch(()=>{});
    return()=>{live=false;};
  },[]);
  const categoryTabs=(templateLife?lifeTabs(templateLife):baseLifeTabs).filter(([id])=>!["weather","goals","todo"].includes(id));
  const chosenCategories=draft.tags.filter(tag=>tag.startsWith("c:")).map(tag=>tag.slice(2));
  const matchingCategories=categoryTabs.filter(([id,name])=>!chosenCategories.includes(id)&&name.toLocaleLowerCase("de").includes(categoryQuery.trim().toLocaleLowerCase("de"))).slice(0,8);
  const query=draft.title.trim().toLocaleLowerCase("de");
  const choices=templateRows.filter(row=>row.title.toLocaleLowerCase("de").startsWith(query));
  const visibleChoices=isNew && titleChoicesOpen && chosenTemplate!==draft.title ? choices : [];
  useEffect(()=>{
    if(titleIndex>=0)document.querySelectorAll("#task-template-options [role=option]")[titleIndex]?.scrollIntoView({block:"nearest"});
  },[titleIndex]);
  const addCategory=(id:string)=>{
    update({tags:[...draft.tags.filter(tag=>tag!=="c:"+id),"c:"+id]});
    setCategoryQuery("");setCategoryOpen(false);setCategoryIndex(0);
  };
  const chooseTemplate=(row:TaskTemplate)=>{
    rememberDraft();
    const next=applyTaskTemplate(draft,row,preserveCalendarSlot||!isNew,useSuggestedDuration);
    setDraft(next);setChosenTemplate(row.title);setTitleChoicesOpen(false);setTitleIndex(-1);setSelectedTitleText("");
  };
  const [repeatDays, setRepeatDays] = useState<number[]|null>(null),
    [repeatWeeks, setRepeatWeeks] = useState(8),
    [repeatInterval, setRepeatInterval] = useState<number|null>(null);
  const [screenshot, setScreenshot] = useState<ScreenshotImport | null>(null);
  const [importedFields, setImportedFields] = useState<string[]>([]);
  const dirty =
    Boolean(screenshot || repeatDays?.length || repeatInterval!==null) || JSON.stringify(draft) !== JSON.stringify(todo);
  type DraftSnapshot = {
    todo: Todo;
    screenshot: ScreenshotImport | null;
    fields: string[];
  };
  const draftPast = useRef<DraftSnapshot[]>([]),
    draftFuture = useRef<DraftSnapshot[]>([]);
  const snapshot = (): DraftSnapshot => ({
    todo: draft,
    screenshot,
    fields: importedFields,
  });
  const restoreDraft = (value: DraftSnapshot) => {
    setDraft(value.todo);
    setScreenshot(value.screenshot);
    setImportedFields(value.fields);
  };
  const rememberDraft = () => {
    draftPast.current.push(snapshot());
    draftFuture.current = [];
    setSaved(false);
  };
  const update = (patch: Partial<Todo>) => {
    rememberDraft();
    setDraft((t) => ({ ...t, ...patch,
      ...("plannedDate" in patch ? {tags:(patch.tags || t.tags).filter((tag)=>tag!=="auto:day")} : {}),
    }));
  };
  const changeScreenshot = (plan: ScreenshotImport) => {
    rememberDraft();
    setScreenshot(plan);
  };
  const imported = (field: string) =>
    importedFields.includes(field) ? true : undefined;
  const [ignoredTitleDetails,setIgnoredTitleDetails]=useState<ReadonlySet<string>>(()=>new Set());
  const [selectedTitleDetail,setSelectedTitleDetail]=useState<string|null>(null);
  const [selectedTitleText,setSelectedTitleText]=useState("");
  const titleField=useRef<HTMLTextAreaElement>(null);
  const readTitle = (raw=draft.title) => {
    if((!isNew && raw===todo.title) || raw===chosenTemplate)return {
      title:raw,description:"",plannedDate:undefined,time:undefined,duration:undefined,location:undefined,repeatDays:[] as number[],repeatInterval:1,spans:[],
    };
    const text=titleSuggestions ? parseQuadrant(raw).title : raw;
    const today=dateKey(new Date());
    const date=draft.plannedDate || today;
    const parsed=screenshot && !ignoredTitleDetails.size
      ? parseRecurringAppointmentInput(text,date,today)
      : parseTypedAppointmentTitle(text,date,today,ignoredTitleDetails);
    const offset=titleSuggestions ? raw.length-raw.trimStart().length : 0;
    return {...parsed,spans:parsed.spans.map(span=>({...span,start:span.start+offset,end:span.end+offset}))};
  };
  const recognized=readTitle();
  const dismissTitleDetail=()=>{
    if(!selectedTitleDetail)return;
    setIgnoredTitleDetails(previous=>new Set([...previous,selectedTitleDetail]));
    setSelectedTitleDetail(null);
    titleField.current?.focus({preventScroll:true});
  };
  const selectTitleDetail=(field:HTMLTextAreaElement)=>{
    const caret=field.selectionStart;
    const span=field.selectionStart===field.selectionEnd && recognized.spans.find(span=>span.start<=caret && span.end>=caret);
    setSelectedTitleDetail(span ? appointmentSpanKey(draft.title,span) : null);
    if(span) setTitleChoicesOpen(false);
  };
  const recurrenceDate=recognized.plannedDate || draft.plannedDate;
  const recurrenceDays=repeatDays ?? (recognized.repeatDays.length ? recognized.repeatDays :
    repeatInterval!==null && recurrenceDate ? [(parseDate(recurrenceDate).getDay()+6)%7] : []);
  const recurrenceInterval=repeatInterval ?? recognized.repeatInterval;
  const titleHighlight=useRef<HTMLDivElement>(null);
  const suggestionMark=findAppointmentCore(draft.title,draft.suggestionCore);
  const canMarkSuggestion=selectedTitleText && !!findAppointmentCore(recognized.title,selectedTitleText);
  const alreadyMarked=!!suggestionMark && (!selectedTitleText || !!findAppointmentCore(suggestionMark.text,selectedTitleText) &&
    !!findAppointmentCore(selectedTitleText,suggestionMark.text));
  const titleMarks=[
    ...recognized.spans.map(span=>({...span,active:selectedTitleDetail===appointmentSpanKey(draft.title,span)})),
    ...(suggestionMark && !recognized.spans.some(span=>span.start<suggestionMark.end && span.end>suggestionMark.start)
      ? [{...suggestionMark,kind:"suggestion",active:false}] : []),
  ].sort((a,b)=>a.start-b.start);
  const markTitleSuggestion=()=>{
    if(alreadyMarked)update({suggestionCore:undefined});
    else if(canMarkSuggestion)update({suggestionCore:selectedTitleText});
    setSelectedTitleText("");
    setTitleChoicesOpen(false);
    const field=titleField.current;
    if(field)field.setSelectionRange(field.selectionEnd,field.selectionEnd);
  };
  const extractTitle = (raw = draft.title) => {
    const categoryEntry = titleSuggestions && raw!==chosenTemplate ? parseQuadrant(raw) : undefined;
    const parsed = readTitle(raw);
    const tags=parsed.plannedDate ? draft.tags.filter((tag)=>tag!=="auto:day") : draft.tags;
    return {
      ...draft,
      title: parsed.title,
      suggestionCore:findAppointmentCore(parsed.title,draft.suggestionCore)?.text,
      tags: categoryEntry?.quadrant ? withQuadrant(tags,categoryEntry.quadrant) : tags,
      location:
        parsed.location ||
        draft.location ||
        addressFromText(draft.description) ||
        "",
      description: [
        ...new Set(
          [draft.description, parsed.description]
            .filter(Boolean)
            .flatMap((text) => text.split(/\n+/)),
        ),
      ].join("\n"),
      plannedDate:
        parsed.plannedDate ||
        (parsed.time
          ? draft.plannedDate || dateKey(new Date())
          : draft.plannedDate),
      time: parsed.time || draft.time,
      duration:
        parsed.duration ||
        (parsed.time ? draft.duration || 60 : draft.duration),
    };
  };
  const applyScreenshot = (text: string, before: string, after: string) => {
    const proposal = parseScreenshotImport(
      text,
      draft.plannedDate || dateKey(new Date()),
    );
    const first = proposal.events[0];
    const title =
      [before.trim(), first.title, after.trim()]
        .filter(Boolean)
        .join(" ")
        .slice(0, 500) || draft.title;
    const next = {
      ...draft,
      title,
      plannedDate: first.plannedDate || draft.plannedDate,
      time: first.time || "",
      duration: first.time ? first.duration || 60 : null,
      location: addressFromText(first.location || "")
        ? first.location
        : draft.location || "",
    };
    const fields = (
      ["title", "plannedDate", "time", "duration", "location"] as const
    ).filter((field) => next[field] !== draft[field]);
    rememberDraft();
    setDraft(next);
    setScreenshot(proposal);
    setImportedFields([
      ...new Set([
        ...importedFields,
        ...fields,
        ...(proposal.events.length > 1 ? ["occurrences"] : []),
        ...(proposal.recurrence ? ["recurrence"] : []),
      ]),
    ]);
    if (next.location !== draft.location) setTravelOptions([]);
    if (!addressFromText(first.location || "")) void findPlace(title, text);
  };
  const destination =
    draft.location ||
    addressFromText(draft.title + "\n" + draft.description) ||
    "";
  const routeReady = Boolean(
    (addressFromText(travelOrigin) ||
      /^-?\d+(?:\.\d+)?,\s*-?\d+(?:\.\d+)?$/.test(travelOrigin) ||
      chosenOrigin === travelOrigin) &&
    (addressFromText(destination) || chosenDestination === destination),
  );
  const calculateTravel = async () => {
    if (!destination || !travelOrigin.trim()) return;
    if (!routeReady) return;
    if (!draft.plannedDate || !draft.time) return;
    if (travelTimer.current !== null) window.clearTimeout(travelTimer.current);
    travelRequest.current?.abort();
    const controller = new AbortController();
    travelRequest.current = controller;
    setTravelBusy(true);
    try {
      const response = await fetch("/api/travel", {
        signal: controller.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: travelOrigin,
          destination,
          start: new Date(`${draft.plannedDate}T${draft.time}`).toISOString(),
          end: new Date(
            new Date(`${draft.plannedDate}T${draft.time}`).getTime() +
              (draft.duration || 60) * 60000,
          ).toISOString(),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (controller.signal.aborted) return;
      setTravelOptions(result.options);
      localStorage.setItem("lifemap-travel-origin", travelOrigin);
    } catch (error) {
      if (!controller.signal.aborted) onError(error);
    } finally {
      if (travelRequest.current === controller) setTravelBusy(false);
    }
  };
  useEffect(() => {
    travelRequest.current?.abort();
    setTravelBusy(false);
    setTravelOptions([]);
    if (
      travelOpen &&
      routeReady &&
      travelOrigin.trim() &&
      destination.trim() &&
      draft.plannedDate &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time)
    ) {
      travelTimer.current = window.setTimeout(
        () => void calculateTravel(),
        700,
      );
    }
    return () => {
      if (travelTimer.current !== null)
        window.clearTimeout(travelTimer.current);
    };
  }, [
    travelOpen,
    routeReady,
    travelOrigin,
    destination,
    draft.plannedDate,
    draft.time,
    draft.duration,
  ]);
  const savingRequest=useRef(false);
  const persist = async () => {
    if (closing || savingRequest.current || (isNew && saved)) return false;
    if (readingImage || imageRequest.current || travelBusy) return false;
    const parsed=extractTitle();
    if(!parsed.title.trim() && !parsed.plannedDate)return false;
    savingRequest.current=true;
    setSaving(true);
    try {
      await onSave(
        parsed,
        screenshot ? screenshotOccurrences(screenshot, parsed) : undefined,
        recurrenceDays.length ? {days:recurrenceDays,weeks:repeatWeeks,interval:recurrenceInterval} : undefined,
        pauseMode && !screenshot && draft.title.trim()==="Pause",
      );
      const categories=parsed.tags.filter(tag=>tag.startsWith("c:")).map(tag=>tag.slice(2));
      if(categories.length && parsed.title.trim() && !(pauseMode && draft.title.trim()==="Pause")) {
        const results=await Promise.allSettled(categories.map(category=>api("/api/task-templates",{category,title:parsed.title,todo:parsed,used:isNew})));
        window.dispatchEvent(new Event("lifemap-templates-changed"));
        if(results.some(result=>result.status==="rejected"))onError(new Error("Termin gespeichert. Die Vorlage konnte nicht aktualisiert werden."));
      }
      setScreenshot(null);
      setImportedFields([]);
      draftPast.current = [];
      draftFuture.current = [];
      setSaved(true);
      return true;
    } catch (e) {
      onError(e);
      return false;
    } finally {
      savingRequest.current=false;
      setSaving(false);
    }
  };
  const beginClose = () => {
    if (closing) return;
    setClosing(true);
    closeTimer.current = window.setTimeout(onClose, 220);
  };
  const close = async (saveDraft=false) => {
    if (closing) return;
    const shouldSave=isNew?saveDraft && (!!draft.title.trim() || (!!draft.plannedDate && dirty)):dirty;
    if(!shouldSave || await persist())beginClose();
  };
  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    },
    [],
  );
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if(e.defaultPrevented || e.isComposing)return;
      if(e.target===panelRef.current && isTitleKey(e) && !taskColorForKey(e.key))return;
      if (
        (e.metaKey || e.ctrlKey) &&
        ["z", "y"].includes(e.key.toLowerCase()) &&
        (Boolean(screenshot) ||
          importedFields.length > 0 ||
          ((e.key.toLowerCase() === "y" || e.shiftKey) &&
            draftFuture.current.length > 0) ||
          !(e.target as HTMLElement).closest(
            "input,textarea,[contenteditable]",
          ))
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const redo = e.key.toLowerCase() === "y" || e.shiftKey;
        const from = redo ? draftFuture.current : draftPast.current,
          to = redo ? draftPast.current : draftFuture.current;
        if (from.length) {
          to.push(snapshot());
          restoreDraft(from.pop()!);
        } else void travel(redo);
        return;
      }
      if (
        onNavigate &&
        ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) &&
        !(e.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable]",
        )
      ) {
        e.preventDefault();
        void (async () => {
          if (!dirty || (await persist())) onNavigate(e.key);
        })();
        return;
      }
      if (
        ["Backspace", "Delete"].includes(e.key) &&
        !(e.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable]",
        )
      ) {
        e.preventDefault();
        e.stopPropagation();
        onDelete();
        return;
      }
      if (
        taskColorForKey(e.key) &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !(e.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable]",
        )
      ) {
        e.preventDefault();
        e.stopPropagation();
        update({
          color: taskColorForKey(e.key),
        });
      }
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener("keydown", listener, true);
    return () => window.removeEventListener("keydown", listener, true);
  });
  useEffect(() => {
    const listener = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", listener);
    return () => window.removeEventListener("beforeunload", listener);
  }, [dirty]);
  return (
    <div
      className={`detail-backdrop task-detail-backdrop ${closing ? "is-closing" : ""}`}
      aria-hidden={closing || undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) void close(true);
      }}
    >
      <aside
        ref={panelRef}
        data-type-title="task"
        data-draft-editor
        className="detail-panel compact-detail"
        data-anchored={pointer?true:undefined}
        data-creation={isNew?true:undefined}
        role="dialog"
        aria-modal="true"
        aria-label={isNew ? "Neue Aufgabe" : "Aufgabendetails"}
        tabIndex={-1}
        onKeyDown={(e) => {
          if(typeTitle(e,(title)=>update({title})))return;
          if (
            e.key !== "Enter" ||
            e.defaultPrevented ||
            e.nativeEvent.isComposing ||
            e.repeat ||
            e.metaKey ||
            e.ctrlKey ||
            e.altKey ||
            e.shiftKey ||
            (e.target as HTMLElement).closest(
              "input,textarea,select,[contenteditable]",
            ) ||
            (e.target as HTMLElement).closest('[role="dialog"]') !==
              e.currentTarget
          )
            return;
          e.preventDefault();
          e.stopPropagation();
          if (saving || readingImage) return;
          void (async () => {
            if (isNew) {
              if (await persist()) beginClose();
            } else await close();
          })();
        }}
        onMouseDown={(e) => {
          if (
            !(e.target as HTMLElement).closest(
              "input,textarea,select,button,a,summary,label,[contenteditable]",
            )
          )
            {e.preventDefault();e.currentTarget.focus({preventScroll:true});}
        }}
      >
        <div className="detail-top">
          <span>
            <Circle size={14} />
            {isNew ? "NEUE AUFGABE" : "AUFGABENDETAILS"}
          </span>
          <button
            type="button"
            className="icon-button"
            aria-label={isNew?"Entwurf schließen":"Details schließen und speichern"}
            onClick={()=>void close()}
          >
            <X size={19} />
          </button>
        </div>
        <div className="detail-scroll">
          <div className="detail-title">
            {notePeriod(draft) && <input type="checkbox" aria-label="To-do abhaken" checked={draft.done} onChange={()=>update({done:!draft.done})}/> }
            <TaskPicture todo={draft} editable />
            <TaskPersonAvatar todo={draft} />
            <div className="appointment-title-input">
            {titleMarks.length>0 && <div className="appointment-title-highlights" aria-hidden="true">
              <div ref={titleHighlight}>{draft.title.slice(0,titleMarks[0].start)}{titleMarks.map((span,index)=>
                <span key={span.start}><mark data-kind={span.kind} data-token-active={span.active || undefined}>{draft.title.slice(span.start,span.end)}</mark>
                  {draft.title.slice(span.end,titleMarks[index+1]?.start ?? draft.title.length)}</span>)}{"\n"}</div>
            </div>}
            <textarea
              ref={titleField}
              onClick={event=>selectTitleDetail(event.currentTarget)}
              onSelect={event=>{
                const field=event.currentTarget;
                const text=field.value.slice(field.selectionStart,field.selectionEnd).trim();
                setSelectedTitleText(text);
                if(text){setTitleChoicesOpen(false);setTitleIndex(-1);}
              }}
              onScroll={event=>{if(titleHighlight.current)titleHighlight.current.style.transform=`translateY(${-event.currentTarget.scrollTop}px)`;}}
              data-initial-focus
              data-title-field
              placeholder="Was möchtest du erledigen?"
              data-shortcut="Enter → Termin erstellen / speichern · Shift Enter → neue Zeile"
              aria-label="Aufgabentitel"
              data-imported={imported("title")}
              value={draft.title}
              maxLength={500}
              aria-autocomplete="list"
              aria-expanded={visibleChoices.length>0}
              aria-controls="task-template-options"
              onFocus={()=>setTitleChoicesOpen(true)}
              onBlur={()=>window.setTimeout(()=>setTitleChoicesOpen(false),130)}
              onChange={(e) => {update({title:e.target.value});setSelectedTitleDetail(null);if(!e.target.value.trim())setIgnoredTitleDetails(new Set());setChosenTemplate(null);setTitleChoicesOpen(true);setTitleIndex(-1);}}
              onKeyDown={(e) => {
                if(selectedTitleDetail && !e.nativeEvent.isComposing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase()==="x"){
                  e.preventDefault();e.stopPropagation();dismissTitleDetail();return;
                }
                if(e.key.startsWith("Arrow") || e.key==="Escape")setSelectedTitleDetail(null);
                if(!e.nativeEvent.isComposing && visibleChoices.length && ["ArrowDown","ArrowUp"].includes(e.key)){e.preventDefault();e.stopPropagation();setTitleIndex(index=>index<0?(e.key==="ArrowDown"?0:visibleChoices.length-1):(index+(e.key==="ArrowDown"?1:visibleChoices.length-1))%visibleChoices.length);return;}
                if(e.key==="Escape"&&titleChoicesOpen){e.preventDefault();e.stopPropagation();setTitleChoicesOpen(false);return;}
                if(!e.nativeEvent.isComposing&&e.key==="Enter"&&titleIndex>=0&&visibleChoices[titleIndex]){e.preventDefault();e.stopPropagation();chooseTemplate(visibleChoices[titleIndex]);return;}
                if (
                  e.key !== "Enter" ||
                  e.shiftKey ||
                  e.metaKey ||
                  e.ctrlKey ||
                  e.altKey ||
                  e.nativeEvent.isComposing
                )
                  return;
                e.preventDefault();
                e.stopPropagation();
                if (
                  e.repeat ||
                  saving ||
                  readingImage
                )
                  return;
                void (async () => {
                  if (await persist()) {
                    beginClose();
                  }
                })();
              }}
              disabled={readingImage}
              onPaste={async (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (readingImage || imageRequest.current) return;
                const input = e.currentTarget;
                const before = draft.title.slice(0, input.selectionStart);
                const after = draft.title.slice(input.selectionEnd);
                const text = e.clipboardData.getData("text/plain");
                const controller = new AbortController();
                imageRequest.current = controller;
                try {
                  const image = await pastedImage(e.clipboardData);
                  if (controller.signal.aborted) return;
                  if (!image) {
                    if (/^[©®™\uFFFC\s]+$/.test(text))
                      throw new Error(
                        "Das Bild wurde von der Zwischenablage nicht übergeben. Bitte den Screenshot erneut in die Zwischenablage kopieren und einfügen.",
                      );
                    if (text) update({title:(before+text+after).slice(0,500)});
                    return;
                  }
                  setReadingImage(true);
                  const prepared = await prepareScreenshot(image);
                  const response = await fetch("/api/ocr", {
                    method: "POST",
                    body: prepared,
                    signal: controller.signal,
                  });
                  const result = await response.json();
                  if (!response.ok) throw new Error(result.error);
                  applyScreenshot(result.text, before, after);
                } catch (error) {
                  if (!controller.signal.aborted) onError(error);
                } finally {
                  imageRequest.current = null;
                  if (!controller.signal.aborted) setReadingImage(false);
                }
              }}
            />
            </div>
          </div>
          {(canMarkSuggestion || alreadyMarked) && <button type="button" className="appointment-suggestion-mark"
            aria-pressed={alreadyMarked} onMouseDown={event=>event.preventDefault()} onClick={markTitleSuggestion}>
            <Bookmark size={14}/>{alreadyMarked ? "Vorschlagsmarkierung entfernen" : "Als Vorschlag markieren"}
          </button>}
          {(recognized.time || recognized.plannedDate || recognized.duration || recognized.repeatDays.length>0) && (
            <div className="recognized-appointment" aria-label="Erkannte Terminangaben">
              {recognized.plannedDate && <span>{parseDate(recognized.plannedDate).toLocaleDateString("de-DE")}</span>}
              {recognized.time && <span>{recognized.time} Uhr</span>}
              {recognized.duration && <span>{recognized.duration} Min.</span>}
              {recognized.repeatDays.length>0 && <span>{recurrenceInterval>1?`Alle ${recurrenceInterval} Wochen · `:""}{recognized.repeatDays.length===7?"Täglich":recognized.repeatDays.map((day)=>DAYS[day].slice(0,2)).join(", ")} · {repeatWeeks} Wochen</span>}
              {selectedTitleDetail && <button className="appointment-ignore-token" type="button" onMouseDown={event=>event.preventDefault()}
                onClick={dismissTitleDetail} aria-label="Angabe als Teil des Titels behalten" title="Als Teil des Titels behalten (X)"><X size={14}/></button>}
            </div>
          )}
          {visibleChoices.length>0 && <div className="task-template-options" data-favorites={!draft.title.trim() || undefined} id="task-template-options" role="listbox" aria-label="Gespeicherte Aufgaben">
            {visibleChoices.map((row,index)=><button key={row.category+row.title} type="button" role="option" aria-selected={titleIndex===index} onMouseDown={event=>event.preventDefault()} onClick={()=>chooseTemplate(row)}><span>{row.title}</span><small>{categoryTabs.find(([id])=>id===row.category)?.[1]}</small></button>)}
          </div>}
          {readingImage && (
            <p role="status" className="assessment-label">
              Screenshot wird gelesen …
            </p>
          )}
          {destination && (
            <a
              className="address-link"
              data-imported={imported("location")}
              href={mapsAddress(destination)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {destination} ↗
            </a>
          )}
          {phonesFromText(draft.description).map((number) => (
            <a
              key={number}
              className="contact-detail-link"
              data-imported={imported("description")}
              href={phoneLink(number)}
            >
              {number} ↗
            </a>
          ))}
          {screenshot && (
            <ScreenshotImportReview
              plan={screenshot}
              draft={draft}
              onChange={changeScreenshot}
            />
          )}
          {screenshot && (placeSearching || placeSuggestions.length > 0) && (
            <div className="screenshot-place-suggestions">
              <small>
                {placeSearching
                  ? "Passender Ort wird gesucht …"
                  : "Adressvorschlag"}
              </small>
              {placeSuggestions.map((p) => (
                <div className="place-proposal" key={p.address}>
                  <button
                    type="button"
                    onClick={() => {
                      update({ location: p.address });
                      setTravelOptions([]);
                      setPlaceSuggestions([]);
                      setImportedFields((f) => [
                        ...new Set([...f, "location"]),
                      ]);
                    }}
                  >
                    <strong>{p.name}</strong>
                    <span>{p.address}</span>
                    <small>Übernehmen</small>
                  </button>
                  <a href={p.url} target="_blank" rel="noopener noreferrer">
                    {p.source} ↗
                  </a>
                </div>
              ))}
            </div>
          )}
          <div className="detail-fields">
            {!(
              (isNew && showSchedule) ||
              screenshot ||
              editSchedule ||
              importedFields.some((f) =>
                ["plannedDate", "time", "duration"].includes(f),
              )
            ) && (
              <div
                className="schedule-summary"
                data-imported={
                  imported("plannedDate") ||
                  imported("time") ||
                  imported("duration")
                }
              >
                {draft.plannedDate
                  ? `${parseDate(draft.plannedDate).toLocaleDateString("de-DE")}${draft.time ? ` · ${draft.time} · ${draft.duration || 60} Min.` : " · Ohne Zeit"}`
                  : "Inbox"}
              </div>
            )}
            {((isNew && showSchedule) ||
              screenshot ||
              importedFields.some((f) =>
                ["plannedDate", "time", "duration"].includes(f),
              )) && (
              <ScheduleFields
                date={draft.plannedDate || ""}
                time={draft.time}
                duration={draft.duration || 60}
                imported={{
                  date: imported("plannedDate"),
                  time: imported("time"),
                  duration: imported("duration"),
                }}
                onChange={(patch) =>
                  update({
                    ...patch,
                    ...(patch.plannedDate !== undefined
                      ? { plannedDate: patch.plannedDate || null }
                      : {}),
                    ...(patch.time !== undefined
                      ? {
                          plannedDate: draft.plannedDate || dateKey(new Date()),
                          duration: draft.duration || 60,
                        }
                      : {}),
                  })
                }
              />
            )}
            {editSchedule &&
              !isNew &&
              !importedFields.some((f) =>
                ["plannedDate", "time", "duration"].includes(f),
              ) && (
                <ScheduleFields
                  showDate={false}
                  time={draft.time}
                  duration={draft.duration || 60}
                  groupLabel={
                    groupCount > 1
                      ? `Uhrzeit für ${groupCount} Tage`
                      : "Uhrzeit"
                  }
                  labels={[
                    "Termindatum",
                    "Gemeinsame Uhrzeit",
                    "Dauer in Stunden",
                  ]}
                  onChange={(patch) =>
                    update({
                      ...patch,
                      duration: patch.duration || draft.duration || 60,
                    })
                  }
                />
              )}
            <div className="detail-schedule-options">
            <details
              className="travel-settings"
              onToggle={(e) => {
                setTravelOpen(e.currentTarget.open);
                if (
                  e.currentTarget.open &&
                  !destination &&
                  !placeSearching &&
                  !placeSearchDone
                )
                  void findPlace();
              }}
            >
              <summary>
                Wegzeit berechnen
                {draft.travelBefore || draft.travelAfter
                  ? ` · ${(draft.travelBefore || 0) + (draft.travelAfter || 0)} Min.`
                  : ""}
              </summary>
              <div className="travel-form">
                <div className="travel-address-field">
                  <span>Startadresse</span>
                  <AddressInput
                    label="Startadresse für Wegzeit"
                    onChoose={setChosenOrigin}
                    value={travelOrigin}
                    locate
                    onError={onError}
                    onChange={(value) => {
                      setTravelOrigin(value);
                      setTravelOptions([]);
                    }}
                  />
                </div>
                <div className="travel-address-field">
                  <span>Zieladresse</span>
                  <AddressInput
                    label="Zieladresse für Wegzeit"
                    onChoose={setChosenDestination}
                    value={destination}
                    onError={onError}
                    onChange={(location) => {
                      update({ location });
                      setTravelOptions([]);
                    }}
                  />
                </div>
                <div className="place-proposals">
                  <button
                    type="button"
                    className="text-button"
                    disabled={placeSearching || !draft.title.trim()}
                    onClick={() => void findPlace()}
                  >
                    <Search size={14} />
                    {placeSearching ? "Ort wird gesucht …" : "Ort vorschlagen"}
                  </button>
                  {placeSuggestions.map((p) => (
                    <div className="place-proposal" key={p.address}>
                      <button
                        type="button"
                        onClick={() => {
                          update({ location: p.address });
                          setChosenDestination(p.address);
                          setTravelOptions([]);
                          setPlaceSuggestions([]);
                        }}
                      >
                        <strong>{p.name}</strong>
                        <span>{p.address}</span>
                        <small>Als Ziel übernehmen</small>
                      </button>
                      <a href={p.url} target="_blank" rel="noopener noreferrer">
                        {p.source} ↗
                      </a>
                    </div>
                  ))}
                  {placeSearchDone &&
                    !placeSuggestions.length &&
                    !destination && (
                      <span className="place-empty">
                        Kein eindeutiger Ort gefunden.
                      </span>
                    )}
                </div>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={
                    !routeReady ||
                    !destination ||
                    !travelOrigin.trim() ||
                    travelBusy ||
                    !draft.time
                  }
                  onClick={() => void calculateTravel()}
                >
                  {travelBusy
                    ? "Route wird berechnet …"
                    : "Hin- und Rückweg berechnen"}
                </button>
                <div className="travel-choices">
                  {(travelOptions.length
                    ? travelOptions
                    : [{ mode: "transit" as const }, { mode: "bike" as const }]
                  ).map((option) => (
                    <div
                      key={option.mode}
                      className={`travel-choice ${draft.travelMode === option.mode ? "selected" : ""}`}
                    >
                      <button
                        type="button"
                        aria-pressed={draft.travelMode === option.mode}
                        disabled={
                          travelBusy ||
                          option.before === undefined ||
                          option.after === undefined
                        }
                        onClick={() =>
                          update({
                            ...extractTitle(),
                            location: destination,
                            travelMode: option.mode,
                            travelBefore: option.before || 0,
                            travelAfter: option.after || 0,
                          })
                        }
                      >
                        <strong>
                          {option.mode === "bike" ? "Fahrrad" : "Bahn + Fußweg"}
                        </strong>
                        {option.before !== undefined ? (
                          <span>
                            {option.before} Min. hin · {option.after} Min.
                            zurück
                          </span>
                        ) : (
                          <span>
                            {option.error || "Nach Berechnung auswählen"}
                          </span>
                        )}
                      </button>
                      {destination && travelOrigin && (
                        <div className="maps-trip-links">
                          <a
                            href={mapsDirections(
                              travelOrigin,
                              destination,
                              option.mode,
                              draft.plannedDate,
                              draft.time,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Google Maps · Hinweg ↗
                          </a>
                          <a
                            href={mapsDirections(
                              travelOrigin,
                              destination,
                              option.mode,
                              draft.plannedDate,
                              draft.time,
                              true,
                              draft.duration || 60,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Rückweg ↗
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {draft.travelMode || draft.travelBefore || draft.travelAfter ? (
                  <div className="travel-minutes">
                    <label>
                      Hinweg
                      <input
                        type="number"
                        min={0}
                        max={1440}
                        aria-label="Hinweg in Minuten"
                        value={draft.travelBefore || 0}
                        onChange={(e) =>
                          update({
                            travelBefore: Math.max(
                              0,
                              Math.min(1440, Number(e.target.value) || 0),
                            ),
                          })
                        }
                      />{" "}
                      Min.
                    </label>
                    <label>
                      Rückweg
                      <input
                        type="number"
                        min={0}
                        max={1440}
                        aria-label="Rückweg in Minuten"
                        value={draft.travelAfter || 0}
                        onChange={(e) =>
                          update({
                            travelAfter: Math.max(
                              0,
                              Math.min(1440, Number(e.target.value) || 0),
                            ),
                          })
                        }
                      />{" "}
                      Min.
                    </label>
                    <span>
                      Gesamt:{" "}
                      {(draft.duration || 60) +
                        (draft.travelBefore || 0) +
                        (draft.travelAfter || 0)}{" "}
                      Min.
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        update({
                          travelBefore: 0,
                          travelAfter: 0,
                          travelMode: "",
                        })
                      }
                    >
                      Wegzeit entfernen
                    </button>
                  </div>
                ) : null}
              </div>
            </details>
            {!screenshot && (
              <RepeatPicker legend="Wiederholungsrhythmus">
                  <label>
                    Uhrzeit{" "}
                    <TimeInput
                      label="Uhrzeit der Wiederholungen"
                      value={draft.time}
                      onChange={(time) =>
                        update({ time, duration: draft.duration || 60 })
                      }
                    />
                  </label>
                  <RepeatDays selected={recurrenceDays} onChange={setRepeatDays}/>
                  <RepeatInterval value={recurrenceInterval} onChange={setRepeatInterval}/>
                  <RepeatWeeks value={repeatWeeks} onChange={setRepeatWeeks}/>
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={
                      !(recognized.plannedDate || draft.plannedDate) || !recurrenceDays.length || !recognized.title.trim() || saving
                    }
                    onClick={async () => {
                      if (await persist()) beginClose();
                    }}
                  >
                    {saving ? "Wird angelegt …" : "Wiederholungen anlegen"}
                  </button>
              </RepeatPicker>
            )}
            </div>
            <div className="detail-reminder-colors">
              <div className="appointment-reminder-picker">
              <button
                type="button"
                className="icon-button reminder-toggle"
                aria-label="Terminerinnerung"
                aria-expanded={reminderOpen}
                data-enabled={reminderMinutes(draft)>0}
                title={reminderOptions.find(([value])=>value===reminderMinutes(draft))?.[1]}
                onClick={() => setReminderOpen(value=>!value)}
              >
                <Bell size={16} />
              </button>
              {reminderOpen && <div role="group" aria-label="Zeitpunkt der Erinnerung" className="appointment-reminder-times">
                {reminderOptions.map(([minutes,label])=><button key={minutes} type="button"
                  aria-pressed={minutes===reminderMinutes(draft)}
                  onClick={()=>{update({reminder:minutes>0,reminderMinutes:minutes});setReminderOpen(false);}}>
                  {label}
                </button>)}
              </div>}
              </div>
              <div className="detail-color-row">
                <ColorPicker
                  expandable
                  value={draft.color}
                  onChange={(color) => update({ color })}
                />
              </div>
            </div>
            <div className="detail-classification">
              <fieldset className="priority-picker">
                <legend className="visually-hidden">Wichtigkeit</legend>
                {(["medium","high"] as const).map((priority)=><button key={priority} type="button"
                  className={`task-flag-button flag-${priority==="high"?"red":"yellow"}`}
                  aria-label={priority==="high"?"Rote Flagge":"Gelbe Flagge"} aria-pressed={taskPriority(draft)===priority}
                  disabled={isExamAppointment(draft.title)} title={isExamAppointment(draft.title) ? "Automatisch hohe Priorität für Prüfung oder Test" : undefined}
                  onClick={()=>update({priority:draft.priority===priority?"none":priority,tags:withQuadrant(draft.tags)})}>
                  <Flag size={16} fill={taskPriority(draft)===priority?"currentColor":"none"}/>
                </button>)}
              </fieldset>
              <div className="detail-category-picker">
                <div className="detail-category-chips">{chosenCategories.map(id=><button type="button" key={id} title="Reiterzuordnung entfernen" onClick={()=>update({tags:draft.tags.filter(tag=>tag!=="c:"+id)})}>{categoryTabs.find(([key])=>key===id)?.[1]||id}</button>)}</div>
                <input placeholder="Zu Reiter hinzufügen …" aria-label="Zu Reiter hinzufügen" role="combobox" aria-expanded={categoryOpen&&matchingCategories.length>0} aria-autocomplete="list" aria-controls="task-category-options" value={categoryQuery} onFocus={()=>setCategoryOpen(true)} onBlur={()=>window.setTimeout(()=>setCategoryOpen(false),130)} onChange={event=>{setCategoryQuery(event.target.value);setCategoryOpen(true);setCategoryIndex(0);}}
                  onKeyDown={event=>{if(["ArrowDown","ArrowUp"].includes(event.key)&&matchingCategories.length){event.preventDefault();event.stopPropagation();setCategoryIndex(index=>(index+(event.key==="ArrowDown"?1:matchingCategories.length-1)+matchingCategories.length)%matchingCategories.length);}
                    else if(event.key==="Enter"&&categoryOpen&&matchingCategories[categoryIndex]){event.preventDefault();event.stopPropagation();addCategory(matchingCategories[categoryIndex][0]);}
                    else if(event.key==="Escape"){event.stopPropagation();setCategoryOpen(false);}
                  }}/>
                {categoryOpen&&matchingCategories.length>0&&<div className="task-template-options" id="task-category-options" role="listbox">{matchingCategories.map(([id,name],index)=><button type="button" key={id} role="option" aria-selected={categoryIndex===index} onMouseDown={event=>event.preventDefault()} onClick={()=>addCategory(id)}>{name}</button>)}</div>}
              </div>
              <label className="detail-tags">
                <span>
                  <Layers2 size={15} aria-hidden="true" />
                </span>
                <input
                  aria-label="Tags, mit Komma getrennt"
                  placeholder="Studium, Privat …"
                  value={draft.tags
                    .filter((x) => x!=="auto:day" && !/^(k|r|h|c|q|d|note-origin|note-todo):/.test(x))
                    .join(", ")}
                  onChange={(e) =>
                    update({
                      tags: [
                        ...draft.tags.filter((x) => x==="auto:day" || /^(k|r|h|c|q|d|note-origin|note-todo):/.test(x)),
                        ...e.target.value.split(",").map((t) => t.trimStart()),
                      ],
                    })
                  }
                  onBlur={() =>
                    update({
                      tags: draft.tags.map((t) => t.trim()).filter(Boolean),
                    })
                  }
                />
              </label>
            </div>
          </div>
          {!isNew && <p className="created-at">
            Erstellt am {new Date(todo.createdAt).toLocaleDateString("de-DE")}
          </p>}
          <div
            className="assistant-section"
            data-escape-layer={chat ? "" : undefined}
          >
            {chat && (
              <button
                hidden
                data-close
                type="button"
                onClick={() => setChat(false)}
              >
                Schließen
              </button>
            )}
          <TaskDescription
            value={draft.description}
            runs={draft.descriptionRuns}
            subtasks={draft.subtasks}
            imported={imported("description")}
            onChange={(patch) => {
              if (patch.description === undefined) {
                update(patch);
                return;
              }
              const location =
                addressFromText(patch.description) ||
                addressFromText(draft.title);
              const changed = location !== (draft.location || "");
              if (changed) setTravelOptions([]);
              update({
                ...patch,
                location,
                ...(changed
                  ? { travelBefore: 0, travelAfter: 0, travelMode: "" as const }
                  : {}),
              });
            }}
          />
            <button
              className="assistant-heading"
              disabled={Boolean(screenshot)}
              onClick={async () => {
                if (!isNew && !chat && dirty && !(await persist())) return;
                setChat(!chat);
              }}
            >
              <span>
                <Sparkles size={18} />
                <span>ChatGPT fragen</span>
              </span>
              <ChevronDown
                size={16}
                style={{ transform: chat ? "rotate(180deg)" : "" }}
              />
            </button>
            {chat && isNew && (
              <p className="assessment-label">
                Nach dem Anlegen kannst du die KI zu dieser Aufgabe fragen.
              </p>
            )}
            {chat && !isNew && (
              <TodoChat
                todo={draft}
                available={aiAvailable}
                onConnected={onAiConnected}
                onBeforeSend={async () => !dirty || (await persist())}
                onApply={(steps) =>
                  update({
                    subtasks: [
                      ...draft.subtasks,
                      ...steps.map((title) => ({
                        id: crypto.randomUUID(),
                        title,
                        done: false,
                      })),
                    ],
                  })
                }
              />
            )}
          </div>
        </div>
        {(!isNew || screenshot) && <div className="detail-bottom">
          {!isNew && <>
          <IconButton
            title="Aufgabe löschen"
            className="delete-button"
            onClick={onDelete}
          >
            <Trash2 size={17} />
          </IconButton>
          <span>
            {saved ? "Gespeichert" : dirty ? "Ungespeicherte Änderungen" : ""}
          </span>
          </>}
          {screenshot && <button
            type="button"
            className="primary-button"
            disabled={saving || readingImage || travelBusy || !draft.title.trim()}
            onClick={async()=>{if(await persist() && isNew)beginClose();}}
          >
            {saving ? <Loader2 size={15} className="spin" /> : <Check size={15} />}
            Screenshot übernehmen
          </button>}
        </div>}
      </aside>
    </div>
  );
}
function TodoChat({
  todo,
  available,
  onBeforeSend,
  onApply,
  onConnected,
}: {
  todo: Todo;
  available: boolean;
  onConnected: () => void;
  onBeforeSend: () => Promise<boolean>;
  onApply: (steps: string[]) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]),
    [input, setInput] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [steps, setSteps] = useState<string[]>([]);
  useEffect(() => {
    api(`/api/chat?todoId=${encodeURIComponent(todo.id)}`)
      .then((data) => setMessages(data.messages))
      .catch((e) => setError(e.message));
  }, [todo.id]);
  async function send(text: string, action?: string) {
    if (busy || !text.trim()) return;
    if (!(await onBeforeSend())) return;
    setBusy(true);
    setError("");
    try {
      const result = await api("/api/chat", {
        todoId: todo.id,
        message: text,
        action,
      });
      setMessages(result.messages);
      setSteps(result.steps || []);
      setInput("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="chat">
      {!available && (
        <details className="api-connect-details">
          <summary>Direkte KI nicht verbunden · API einrichten</summary>
          <AiConnection onConnected={onConnected} />
        </details>
      )}
      <div className="chat-actions">
        {[
          ["steps", "In Schritte zerlegen"],
          ["estimate", "Zeit einschätzen"],
          ["study", "Lernplan erstellen"],
          ["explain", "Verständlich erklären"],
          ["priority", "Priorität einschätzen"],
        ].map(([action, label]) => (
          <button
            key={action}
            disabled={busy}
            onClick={() => (available ? send(label, action) : setInput(label))}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="chat-messages" aria-live="polite">
        {messages.map((m) => (
          <div className={`message ${m.role}`} key={m.id}>
            <span>{m.role === "user" ? "Du" : "Assistent"}</span>
            <p>{m.content}</p>
          </div>
        ))}
        {busy && (
          <div className="chat-thinking">
            <Loader2 size={14} className="spin" />
            Denkt mit …
          </div>
        )}
      </div>
      {steps.length > 0 && (
        <div className="suggestion">
          <strong>Vorgeschlagene Unteraufgaben</strong>
          <ul>
            {steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
          <button
            className="secondary-button"
            onClick={() => {
              onApply(steps);
              setSteps([]);
            }}
          >
            Diese Schritte übernehmen
          </button>
          <small>Danach mit „Speichern“ bestätigen.</small>
        </div>
      )}
      {error && <p className="inline-error">{error}</p>}
      <form
        className="chat-input"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input
          aria-label="Nachricht an den KI-Assistenten"
          placeholder="Wie gehe ich das am besten an?"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={busy}
        />
        <button
          disabled={!available || busy || !input.trim()}
          aria-label="Nachricht senden"
        >
          <ArrowRight size={16} />
        </button>
      </form>
      {!available && (
        <div className="chatgpt-handoff">
          <button
            className="secondary-button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  `Hilf mir bei dieser Aufgabe: ${input || "Wie gehe ich am besten vor?"}\n${JSON.stringify({ title: todo.title, description: todo.description, notes: todo.notes, subtasks: todo.subtasks, plannedDate: todo.plannedDate, time: todo.time, duration: todo.duration })}`,
                );
                setError("Für ChatGPT kopiert.");
              } catch {
                setError("Kopieren wurde vom Browser blockiert.");
              }
            }}
          >
            Für ChatGPT kopieren
          </button>
          <a href="https://chatgpt.com/" target="_blank" rel="noreferrer">
            ChatGPT öffnen ↗
          </a>
        </div>
      )}
    </div>
  );
}
function DesktopAccountActions({online}:{online:boolean}) {
  const [send,setSend]=useState<((action:string)=>void)|null>(null);
  useEffect(()=>{
    const host=(window as Window & {chrome?:{webview?:{postMessage:(action:string)=>void}}}).chrome?.webview;
    if(host)setSend(()=> (action:string)=>host.postMessage(action));
  },[]);
  if(!send)return null;
  return <button type="button" className="secondary-button"
    onClick={()=>send(online ? "lifemap-account-local" : "lifemap-account-online")}>
    {online ? "Lokale LifeMap öffnen" : "Mit Google online öffnen …"}
  </button>;
}

function Settings({
  privateAccount,
  reminders,
  state,
  shortcutHints,
  onClose,
  onRefresh,
  onError,
  accent,
  onAccent,
}: {
  privateAccount: boolean;
  reminders: ReturnType<typeof useAppointmentReminders>;
  state: AppState;
  shortcutHints: ReturnType<typeof useShortcutPreferences>;
  accent: string;
  onAccent: (v: string) => void;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onError: (e: unknown) => void;
}) {
  const [name, setName] = useState(""),
    [url, setUrl] = useState(""),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState("");
  async function act(body: unknown) {
    setBusy(true);
    setStatus("");
    try {
      const result = await api("/api/calendar", body);
      await onRefresh();
      setStatus(result.message || "Kalender aktualisiert.");
      setName("");
      setUrl("");
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className="modal settings-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Kalender und Einstellungen"
      >
        <div className="modal-heading">
          <h2>Einstellungen</h2>
          <IconButton title="Einstellungen schließen" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </div>
        <details className="settings-section">
          <summary>Konto</summary>
          {privateAccount ? (
            <form action="/api/auth/logout" method="post">
              <button type="submit" className="secondary-button">Abmelden</button>
            </form>
          ) : <p>Lokale Nutzung</p>}
          <DesktopAccountActions online={privateAccount}/>
        </details>
        <h3>Kalender</h3>
        <div className="connection-list">
          {state.connections.map((c) => (
            <div className="connection" key={c.id}>
              <span className="connection-icon" style={{ color: c.color }}>
                <CalendarDays size={19} />
              </span>
              <div>
                <strong>{c.name}</strong>
                <CalendarOptions connection={c} onRefresh={onRefresh} />
                {c.lastError && (
                  <small className="sync-error" role="status">
                    {c.lastError}
                  </small>
                )}
              </div>
              {(
                <button
                  className="icon-button"
                  disabled={busy}
                  title="Kalender synchronisieren"
                  aria-label="Kalender synchronisieren"
                  onClick={() => act({ action: "sync", id: c.id })}
                >
                  <RefreshCw size={16} />
                </button>
              )}
              <button
                className="icon-button"
                disabled={busy}
                title="Kalender entfernen"
                aria-label={`Kalender ${c.name} entfernen`}
                onClick={() => act({ action: "disconnect", id: c.id })}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
        <AppointmentReminderSettings reminders={reminders} privateAccount={privateAccount}/>
        <details className="settings-section"><summary>Verbindungen und Tastenkürzel</summary>
          <TodoistSettings onRefresh={onRefresh} />
          <ShortcutSettings preference={shortcutHints.preference} enabled={shortcutHints.enabled} onChange={shortcutHints.configure}/>
          <ReminderSetup />
        </details>
        <details className="settings-section"><summary>Designfarbe</summary>
          <fieldset className="theme-picker">
            <legend>Gesamtdesign</legend>
            {[
              ["green", "Salbei"],
              ["midnight", "Tintenblau"],
              ["blue", "Ozean"],
              ["purple", "Lavendel"],
              ["orange", "Aprikose"],
              ["rose", "Rosé"],
            ].map(([v, label]) => (
              <button
                key={v}
                type="button"
                className={`theme-choice theme-${v}`}
                aria-pressed={accent === v}
                onClick={() => onAccent(v)}
              >
                <i />
                {label}
              </button>
            ))}
          </fieldset>
        </details>
        <details className="settings-section"><summary>Kalender importieren</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act({ action: "connect", name: name || "Mein Kalender", url });
            }}
          >
            <label>
              Kalendername
              <input
                placeholder="z. B. Universität"
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              iCal-Adresse
              <input
                type="url"
                placeholder="https://…/kalender.ics"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
              />
            </label>
            <button disabled={busy || !url} className="primary-button">
              {busy ? (
                <Loader2 className="spin" size={15} />
              ) : (
                <Plus size={15} />
              )}
              Kalender verbinden
            </button>
          </form>
          <div className="file-import">
            <span>oder</span>
            <label className="secondary-button">
              <Upload size={15} />
              ICS-Datei importieren
              <input
                type="file"
                accept=".ics,text/calendar"
                disabled={busy}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 2 * 1024 * 1024) {
                    onError(
                      new Error("Die ICS-Datei darf höchstens 2 MB groß sein."),
                    );
                    return;
                  }
                  await act({
                    action: "connect",
                    name: name || file.name.replace(/\.ics$/i, ""),
                    content: await file.text(),
                  });
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          {status && <p className="success-message">{status}</p>}
          <a className="secondary-button" href="/api/export?format=ics" download="lifemap-kalender.ics">
            <Download size={15} /> LifeMap-Kalender exportieren (.ics)
          </a>
        </details>
        <CalendarSubscriptionSettings/>
        <details className="settings-section"><summary>Datensicherung</summary>
          <a className="secondary-button" href="/api/export" download>
            <Download size={15} />
            Datensicherung herunterladen
          </a>
        </details>
        <div className="settings-section">
          <h3>Als App verwenden</h3>
          <p>
            Öffne das Browsermenü und wähle „App installieren“ oder „Zum
            Home-Bildschirm“. Zum Bearbeiten muss der lokale Server erreichbar
            sein.
          </p>
        </div>
      </section>
    </div>
  );
}
