import { addDays, dateKey, isDateKey, parseDate } from "../dates.ts";
import type { CalendarEvent } from "../types";

export type EventSchedule = Pick<CalendarEvent,"start"|"end"|"allDay">;
export type EventDetails = Partial<EventSchedule & Pick<CalendarEvent,"description"|"location"|"optional"|"optionalTimeZone">>;
export type RecurringSchedule = { offset:number; duration?:number; allDay?:boolean };
export type RecurringDetails = Pick<EventDetails,"description"|"location"> & {schedule?:RecurringSchedule};
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const dayMs=86400000;
const limit=dayMs*366*50;

export function readEventDetails(input:unknown):EventDetails {
  if(input===undefined)return {};
  if(!input || typeof input!=="object")throw Error("Ungültige Termindaten.");
  const data=input as Record<string,unknown>,result:EventDetails={};
  if(data.optional!==undefined){
    if(typeof data.optional!=="boolean")throw Error("Ungültiger Teilnahmestatus.");
    result.optional=data.optional;
  }
  if(data.optionalTimeZone!==undefined){
    if(typeof data.optionalTimeZone!=="string" || data.optionalTimeZone.length>80)throw Error("Ungültige Zeitzone.");
    try { new Intl.DateTimeFormat("de-DE",{timeZone:data.optionalTimeZone}); }
    catch { throw Error("Ungültige Zeitzone."); }
    result.optionalTimeZone=data.optionalTimeZone;
  }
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

export function missedOptionalEvent(event:CalendarEvent,now=new Date()) {
  if(!event.optional)return false;
  if(!event.optionalTimeZone)return (event.allDay?event.start:dateKey(new Date(event.start)))<dateKey(now);
  const formatter=new Intl.DateTimeFormat("sv-SE",{timeZone:event.optionalTimeZone,year:"numeric",month:"2-digit",day:"2-digit"});
  return (event.allDay?event.start:formatter.format(new Date(event.start)))<formatter.format(now);
}

export function readRecurringDetails(input:unknown):RecurringDetails {
  const details=readEventDetails(input);
  if(input===undefined)return {};
  const {schedule}=input as {schedule?:RecurringSchedule};
  if(details.start!==undefined || (schedule!==undefined &&
    (!schedule || !Number.isSafeInteger(schedule.offset) || Math.abs(schedule.offset)>limit ||
      (schedule.duration!==undefined && (!Number.isSafeInteger(schedule.duration) || schedule.duration<=0 || schedule.duration>limit)) ||
      (schedule.allDay!==undefined && typeof schedule.allDay!=="boolean"))))
    throw Error("Ungültige Terminserie.");
  return {
    ...(details.location!==undefined?{location:details.location}:{}),
    ...(details.description!==undefined?{description:details.description}:{}),
    ...(schedule?{schedule:{offset:schedule.offset,duration:schedule.duration,allDay:schedule.allDay}}:{}),
  };
}

export function applyRecurringSchedule(event:EventSchedule,change:RecurringSchedule):EventSchedule {
  const source=Date.parse(event.start);
  const allDay=change.allDay ?? event.allDay;
  const shifted=source+change.offset;
  const start=allDay?Math.floor(shifted/dayMs)*dayMs:shifted;
  const duration=change.duration ?? (Date.parse(event.end)-source);
  const end=start+(allDay?Math.max(1,Math.round(duration/dayMs))*dayMs:duration);
  const stamp=(value:number)=>allDay?new Date(value).toISOString().slice(0,10):new Date(value).toISOString();
  return {start:stamp(start),end:stamp(end),allDay};
}

export function recurringScheduleChange(current:EventSchedule,next:EventSchedule):RecurringSchedule {
  const start=Date.parse(current.start), newStart=Date.parse(next.start);
  const duration=Date.parse(next.end)-newStart;
  return {offset:newStart-start,
    ...(duration!==Date.parse(current.end)-start?{duration}:{}),
    ...(current.allDay!==next.allDay?{allDay:next.allDay}:{})};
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
