import type { NoteRun } from "./note-format";
import type { TaskColor } from "./task-colors";
export type Priority = "none" | "low" | "medium" | "high";
export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}
export interface Todo {
  calendarGroupColor?: string;
  id: string;
  title: string;
  suggestionCore?: string;
  description: string;
  descriptionRuns?: NoteRun[];
  notes: string;
  done: boolean;
  priority: Priority;
  reminder?: boolean;
  reminderMinutes?: number;
  location?: string;
  travelBefore?: number;
  travelAfter?: number;
  travelMode?: "" | "bike" | "transit";
  seriesId?: string;
  color?: TaskColor;
  plannedDate: string | null;
  time: string;
  deadline: string | null;
  duration: number | null;
  tags: string[];
  subtasks: Subtask[];
  position: number;
  createdAt: string;
}
export interface CalendarConnection {
  id: string;
  name: string;
  provider: string;
  sourceType: "url" | "file";
  color: string;
  lastSynced: string;
  lastAttemptAt: string;
  lastError: string;
}
export interface CalendarEvent {
  optional?: boolean;
  optionalTimeZone?: string;
  breaks?: {start:number;end:number}[];
  seriesId?: string;
  color?: string;
  group?: string;
  originalTitle?: string;
  originalStart?: string;
  id: string;
  connectionId: string;
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  location: string;
  description: string;
}
export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}
export interface AppState {
  todos: Todo[];
  events: CalendarEvent[];
  connections: CalendarConnection[];
  dayNotes: Record<string, string>;
  aiAvailable: boolean;
}
