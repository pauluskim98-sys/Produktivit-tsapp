const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const notePattern = new RegExp(`^note:(root|${uuid}):${uuid}$`);
const folderPattern = new RegExp(`^note-folder:${uuid}$`);

export function notebookFolder(key: string) {
  return notePattern.exec(key)?.[1];
}

export function isNotebookFolder(key: string) {
  return folderPattern.test(key);
}

const columnPattern = new RegExp(`^note-column:${uuid}:(.+)$`);

export function notebookColumnParent(key: string) {
  return columnPattern.exec(key)?.[1];
}

export const dayHeaderNoteKey = (date: string) => `day-header:${date}`;
import { stepCalendarPeriod, type BrowsePeriod } from "./calendar-interactions.ts";
import { addDays, dateKey, isDateKey, parseDate } from "./dates.ts";


export type NotebookPeriod = "day" | BrowsePeriod;
export const notebookPeriods = ["day","week","month","year"] as const;
export const notebookPeriodLabels = {day:"Tag",week:"Woche",month:"Monat",year:"Jahr"};

export function notebookPeriodOf(key: string): NotebookPeriod | undefined {
  const [period,day,...rest]=key.split(":");
  if(day===undefined && isDateKey(period))return "day";
  if(!rest.length && isDateKey(day) && (period==="week" || period==="month" || period==="year"))return period;
}

export function notebookPeriodKey(period: NotebookPeriod, day: string) {
  return period==="day"?day:`${period}:${stepCalendarPeriod(day,period,0)}`;
}

export function stepNotebookPeriod(key: string, period: NotebookPeriod, direction: number) {
  const day=key.slice(-10);
  return period==="day"?dateKey(addDays(parseDate(day),direction)):`${period}:${stepCalendarPeriod(day,period,direction)}`;
}

export function replaceNotebookPeriod(tabs: string[], key: string) {
  const period=notebookPeriodOf(key);
  if(!period)return tabs.includes(key)?tabs:[...tabs,key];
  const index=tabs.findIndex(tab=>notebookPeriodOf(tab)===period);
  if(index<0)return [...tabs,key];
  const samePeriod=(tab:string)=>notebookPeriodOf(tab)===period;
  const next=tabs.flatMap((tab,i)=>i===index?[key]:samePeriod(tab)?[]:[tab]);
  return next.length===tabs.length && next.every((tab,i)=>tab===tabs[i]) ? tabs : next;
}
