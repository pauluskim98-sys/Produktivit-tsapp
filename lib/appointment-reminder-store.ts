import type { DatabaseSync } from "node:sqlite";
import { reminderClock, storedReminderMinutes, type DueAppointment } from "./appointment-reminders";

type Profile = { email:string; emailEnabled:number; defaultMinutes:number; zone:string; seenAt:number };

export function reminderProfile(database:DatabaseSync):Profile {
  return database.prepare("SELECT email,emailEnabled,defaultMinutes,zone,seenAt FROM AppointmentReminderProfile WHERE id=1").get() as Profile
    ?? {email:"",emailEnabled:1,defaultMinutes:0,zone:"UTC",seenAt:0};
}

export function dueAppointments(database:DatabaseSync,zone:string,now:number) {
  const toInstant=reminderClock(zone);
  const rows=database.prepare(`SELECT id,title,plannedDate,time,reminder FROM Todo t
    WHERE reminder>0 AND done=0 AND plannedDate IS NOT NULL AND plannedDate<=?
    AND NOT EXISTS (SELECT 1 FROM TodoTag tt JOIN Tag tag ON tag.id=tt.tagId WHERE tt.todoId=t.id AND tag.name='stored')`)
    .all(new Date(now+8*86400000).toISOString().slice(0,10)) as
    {id:string;title:string;plannedDate:string;time:string;reminder:number}[];
  return rows.flatMap((row):DueAppointment[]=>{
    const minutes=storedReminderMinutes(row.reminder);
    if(!minutes)return [];
    const time=row.time || "09:00";
    const start=toInstant(row.plannedDate,time);
    const due=start-minutes*60000;
    return due<=now?[{id:row.id,title:row.title,day:row.plannedDate,time,due,overdue:start<now}]:[];
  }).sort((a,b)=>b.due-a.due);
}
