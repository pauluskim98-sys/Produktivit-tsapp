import { addDays, dateKey, isDateKey, parseDate } from "../dates.ts";
import type { CalendarEvent } from "../types";

export type EventSchedule = Pick<CalendarEvent,"start"|"end"|"allDay">;
export type EventDetails = Partial<EventSchedule & Pick<CalendarEvent,"description"|"location">>;
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export function readEventDetails(input:unknown):EventDetails {
  if(input===undefined)return {};
  if(!input || typeof input!=="object")throw Error("Ungültige Termindaten.");
  const data=input as Record<string,unknown>,result:EventDetails={};
  for(const key of ["description","location"] as const){
    if(data[key]===undefined)continue;
    if(typeof data[key]!=="string" || data[key].length>(key==="location"?500:10000))throw Error("Ungültige Termindetails.");
    result[key]=data[key];
  }
  if(data.start===undefined && data.end===undefined && data.allDay===undefined)return result;
  const {start,end,allDay}=data;
  const valid=(value:unknown)=>typeof value==="string" && timestamp.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString()===value;
  if(typeof allDay!=="boolean" || typeof start!=="string" || typeof end!=="string" ||
    (allDay?(!isDateKey(start)||!isDateKey(end)):(!valid(start)||!valid(end))) || start>=end)
    throw Error("Das Terminende muss nach dem Beginn liegen.");
  return {...result,start,end,allDay};
}

export function moveImportedEvent(event:EventSchedule, day:string, time?:string):EventSchedule {
  if(event.allDay){
    const days=(Date.parse(event.end)-Date.parse(event.start))/86400000;
    return {start:day,end:dateKey(addDays(parseDate(day),days)),allDay:true};
  }
  const current=new Date(event.start);
  const clock=time ?? `${String(current.getHours()).padStart(2,"0")}:${String(current.getMinutes()).padStart(2,"0")}`;
  const start=new Date(`${day}T${clock}:00`);
  return {start:start.toISOString(),end:new Date(start.valueOf()+Date.parse(event.end)-current.valueOf()).toISOString(),allDay:false};
}

export function resizeImportedEvent(event:EventSchedule, edge:"start"|"end", minutes:number):EventSchedule {
  const start=Date.parse(event.start),end=Date.parse(event.end),offset=Math.round(minutes/15)*900000;
  const min=Math.min(end-start,900000);
  const target=edge==="start"?Math.min(start+offset,end-min):Math.max(end+offset,start+min);
  return {start:edge==="start"?new Date(target).toISOString():event.start,
    end:edge==="end"?new Date(target).toISOString():event.end,allDay:false};
}
