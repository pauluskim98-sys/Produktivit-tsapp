import test from "node:test";
import assert from "node:assert/strict";
import { reminderClock, reminderMinutes, storedReminderMinutes } from "../lib/appointment-reminders.ts";
import { missedOptionalEvent } from "../lib/calendar/event-edit.ts";
import { applyCalendarRules, type CalendarRule } from "../lib/calendar/overrides.ts";
import type { CalendarEvent } from "../lib/types.ts";

test("legacy reminders remain one day ahead and explicit settings take precedence",()=>{
  assert.equal(storedReminderMinutes(1),1440);
  assert.equal(storedReminderMinutes(10),10);
  assert.equal(reminderMinutes({reminder:true,reminderMinutes:0}),0);
  const clock=reminderClock("Europe/Berlin");
  assert.equal(clock("2026-03-29","09:00"),Date.parse("2026-03-29T07:00:00Z"));
  assert.equal(clock("2026-03-28","09:00"),Date.parse("2026-03-28T08:00:00Z"));
});

test("a missed optional occurrence expires at its local midnight without affecting its series",()=>{
  const first:CalendarEvent={id:"first",connectionId:"import",seriesId:"series",title:"Training",
    start:"2026-12-07T17:00:00.000Z",end:"2026-12-07T18:00:00.000Z",allDay:false,location:"",description:""};
  const next={...first,id:"next",start:"2026-12-14T17:00:00.000Z",end:"2026-12-14T18:00:00.000Z"};
  const rule:CalendarRule={connectionId:"import",kind:"event",key:first.id,label:first.title,
    title:"",color:"",hidden:0,details:JSON.stringify({optional:true,optionalTimeZone:"Europe/Berlin"})};
  const events=applyCalendarRules([first,next],[rule]);
  assert.equal(missedOptionalEvent(events[0],new Date("2026-12-07T22:59:59Z")),false);
  assert.deepEqual(events.filter(event=>!missedOptionalEvent(event,new Date("2026-12-07T23:00:00Z"))),[next]);
  assert.equal(missedOptionalEvent({...events[0],optional:false},new Date("2026-12-09")),false);
});
