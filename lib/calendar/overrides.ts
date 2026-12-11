import type { CalendarEvent } from "../types";
import { applyRecurringSchedule, readEventDetails, readRecurringDetails } from "./event-edit.ts";
export type CalendarRule = { connectionId:string; kind:"event"|"series"|"title"|"weekday"|"group"|"group-title"; key:string; label:string; title:string; color:string; hidden:number; details?:string };
export type NativeCalendarConfig = {id:"lifemap";name:string;color:string;rules:CalendarRule[]};
export const nativeCalendarDefaults:NativeCalendarConfig={id:"lifemap",name:"Lifemap",color:"#27845e",rules:[]};
export function nativeGroupColor(title:string,rules:CalendarRule[]) {
  const key=eventTitleKey(title);
  return rules.findLast((rule)=>rule.kind==="group-title" && rule.key===key)?.color ||
    rules.findLast((rule)=>rule.kind==="group" && key.includes(rule.key))?.color;
}
export function eventTitleKey(title: string) {
  return title.trim().toLocaleLowerCase("de-DE");
}
const weekdays=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const weekdayFormatters=new Map<string,Intl.DateTimeFormat>();
function sourceDay(event:CalendarEvent,zone:string) {
  const start=event.originalStart || event.start;
  const timeZone=start.length===10?"UTC":zone;
  let formatter=weekdayFormatters.get(timeZone);
  if(!formatter){
    try {formatter=new Intl.DateTimeFormat("en-CA",{timeZone,weekday:"short",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});}
    catch {return null;}
    if(weekdayFormatters.size>=64)weekdayFormatters.clear();
    weekdayFormatters.set(timeZone,formatter);
  }
  const date=new Date(start);
  if(!Number.isFinite(date.valueOf()))return null;
  const parts=Object.fromEntries(formatter.formatToParts(date).map(part=>[part.type,part.value]));
  return {weekday:parts.weekday,date:`${parts.year}-${parts.month}-${parts.day}`,
    time:start.length===10 ? "all-day" : `${parts.hour}:${parts.minute}`};
}
export function calendarWeekdayKey(event:CalendarEvent,zone:string) {
  const title=eventTitleKey(event.originalTitle || event.title);
  if(event.seriesId || !title || title.length>300 || !zone || zone.length>80)return null;
  const day=sourceDay(event,zone);
  return day?{key:JSON.stringify([zone,day.weekday,title,day.time]),date:day.date}:null;
}
export function readCalendarWeekdayKey(value:string):[string,string,string,string?]|null {
  try {
    const raw=JSON.parse(value);
    if(Array.isArray(raw) && (raw.length===3 || raw.length===4) && raw.every(part=>typeof part==="string") &&
      raw[0] && raw[0].length<=80 && weekdays.includes(raw[1]) && raw[2] && raw[2].length<=300 &&
      (raw.length===3 || raw[3]==="all-day" || /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(raw[3])))
      return [raw[0],raw[1],raw[2],raw[3]];
  }catch{}
  return null;
}
export function hasMatchingCalendarWeekday(events: CalendarEvent[], event: CalendarEvent, zone:string) {
  const reference=calendarWeekdayKey(event,zone);
  if(!reference)return false;
  const title=eventTitleKey(event.originalTitle || event.title);
  return events.some(other=>{
    if(other.connectionId!==event.connectionId || other.id===event.id || other.seriesId ||
      eventTitleKey(other.originalTitle || other.title)!==title)return false;
    const candidate=calendarWeekdayKey(other,zone);
    return candidate?.key===reference.key && candidate.date!==reference.date;
  });
}
export async function resolveImportedSeries(event:CalendarEvent,events:CalendarEvent[],zone:string):Promise<"series"|"weekday"|null> {
  if(event.seriesId)return "series";
  if(hasMatchingCalendarWeekday(events,event,zone))return "weekday";
  const query=new URLSearchParams({id:event.connectionId,eventId:event.id,timeZone:zone});
  const response=await fetch("/api/calendar-edit?"+query,{cache:"no-store"});
  if(!response.ok)throw Error("Die Terminserie konnte nicht geprüft werden.");
  const {scope}=await response.json();
  return scope==="series" || scope==="weekday" ? scope : null;
}

export function applyCalendarRules(events:CalendarEvent[], rules:CalendarRule[]) {
  const byCalendar=new Map<string,CalendarRule[]>();
  for(const rule of rules) {const list=byCalendar.get(rule.connectionId)||[]; list.push(rule);byCalendar.set(rule.connectionId,list);}
  return events.flatMap((event)=>{
    const matches=(byCalendar.get(event.connectionId)||[]).filter((rule)=>{
      if(rule.kind==="event")return rule.key===event.id;
      if(rule.kind==="series")return rule.key===event.seriesId;
      const title=eventTitleKey(event.originalTitle||event.title);
      if(rule.kind==="weekday"){
        const pattern=readCalendarWeekdayKey(rule.key);
        if(event.seriesId || !pattern || title!==pattern[2])return false;
        const day=sourceDay(event,pattern[0]);
        // Existing three-part rules keep the scope that was saved before start times were stored.
        return day?.weekday===pattern[1] && (pattern[3]===undefined || day.time===pattern[3]);
      }
      if(rule.kind==="group-title")return title===rule.key;
      return rule.kind==="title" ? !event.seriesId && title===rule.key : title.includes(rule.key);
    });
    if(matches.some((r)=>r.hidden))return [];
    const ordered=[...matches.filter((r)=>r.kind==="group"),...matches.filter((r)=>r.kind==="group-title"),...matches.filter((r)=>r.kind==="series" || r.kind==="title"),...matches.filter((r)=>r.kind==="weekday"),...matches.filter((r)=>r.kind==="event")];
    return [ordered.reduce((e,r)=>{
      let details={};
      if(r.details)try{
        const stored=JSON.parse(r.details);
        if(r.kind==="series" || r.kind==="title" || r.kind==="weekday"){
          const {schedule,...fields}=readRecurringDetails(stored);
          details=schedule?{...fields,...applyRecurringSchedule(e,schedule)}:fields;
        }else details=readEventDetails(stored);
      }catch{}
      return {...e,...details,...(r.title?{title:r.title}:{}),...(r.color?{color:r.color}:{}),...(r.kind.startsWith("group")?{group:r.label}:{})};
    },event)];
  });
}
