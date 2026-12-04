import test from "node:test";
import assert from "node:assert/strict";
import { parseICS } from "../lib/calendar/ics.ts";
import { applyCalendarRules, calendarWeekdayKey, hasMatchingCalendarWeekday, type CalendarRule } from "../lib/calendar/overrides.ts";
import { moveImportedEvent, readEventDetails, resizeImportedEvent } from "../lib/calendar/event-edit.ts";

test("calendar rules distinguish occurrences, series and title groups across syncs", () => {
  const source = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:VEVENT", "UID:series",
    "DTSTART:20261105T090000Z", "DTEND:20261105T100000Z",
    "RRULE:FREQ=WEEKLY;COUNT=2", "SUMMARY:Training", "END:VEVENT",
    "BEGIN:VEVENT", "UID:single", "DTSTART:20261106T090000Z",
    "DTEND:20261106T100000Z", "SUMMARY:Training", "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const parse = (id: string) => parseICS(source, id, new Date("2026-11-05"));
  const events = parse("own");
  const series = events.filter((event) => event.seriesId);
  assert.equal(series.length, 2);
  assert.equal(series[0].seriesId, series[1].seriesId);
  assert.notEqual(series[0].id, series[1].id);
  const group: CalendarRule = { connectionId: "own", kind: "group", key: "training", label: "Sport", title: "", color: "#123456", hidden: 0 };
  const occurrence: CalendarRule = { ...group, kind: "event", key: series[0].id, title: "Probe", color: "#654321" };
  const edited = applyCalendarRules([...events, ...parse("other")], [occurrence, group]);
  assert.equal(edited.find((event) => event.id === occurrence.key)?.color, "#654321");
  assert.equal(edited.find((event) => event.id === series[1].id)?.group, "Sport");
  assert.ok(edited.filter((event) => event.connectionId === "other").every((event) => !event.color));
  assert.equal(applyCalendarRules(events, [{ ...occurrence, hidden: 1 }]).length, 2);
  assert.equal(applyCalendarRules(parse("own"), [{ ...occurrence, kind: "series", key: series[0].seriesId!, hidden: 1 }]).length, 1);
});

test("imported schedule edits preserve the feed occurrence and its matching rules",()=>{
  const event={id:"occurrence",connectionId:"import",title:"Training",start:"2026-11-05T09:00:00.000Z",
    end:"2026-11-05T10:00:00.000Z",allDay:false,location:"",description:"Alt"};
  const details=resizeImportedEvent(event,"end",-30);
  const rule:CalendarRule={connectionId:"import",kind:"event",key:event.id,label:event.title,title:"",color:"",hidden:0,
    details:JSON.stringify({...details,description:"",location:"Halle"})};
  assert.deepEqual(applyCalendarRules([event],[rule])[0],{...event,...details,description:"",location:"Halle"});
  assert.equal(event.end,"2026-11-05T10:00:00.000Z");
  assert.throws(()=>readEventDetails({...details,end:details.start}));
  assert.deepEqual(moveImportedEvent({start:"2026-11-05",end:"2026-11-07",allDay:true},"2026-11-10"),
    {start:"2026-11-10",end:"2026-11-12",allDay:true});
});

test("inferred series follow the original weekday, title and start in the calendar's local time",()=>{
  const first={id:"first",connectionId:"import",title:"Training",start:"2026-03-22T23:30:00.000Z",
    end:"2026-03-23T00:30:00.000Z",allDay:false,location:"",description:""};
  const monday={...first,id:"later",title:"Bereits umbenannt",originalTitle:"Training",
    originalStart:"2026-03-29T22:30:00.000Z",start:"2026-03-30T22:30:00.000Z",end:"2026-03-30T23:30:00.000Z"};
  const tuesday={...first,id:"different",start:"2026-03-30T22:30:00.000Z",end:"2026-03-30T23:30:00.000Z"};
  const sameDate={...first,id:"same",start:"2026-03-23T08:30:00.000Z"};
  const wrongTime={...first,id:"later-in-day",start:"2026-03-30T08:30:00.000Z"};
  const allDay={...first,id:"all-day",start:"2026-03-30",end:"2026-03-31",allDay:true};
  assert.equal(hasMatchingCalendarWeekday([first,tuesday,sameDate,wrongTime,allDay],first,"Europe/Berlin"),false);
  assert.equal(hasMatchingCalendarWeekday([first,monday,tuesday],first,"Europe/Berlin"),true);
  const inferred:CalendarRule={connectionId:"import",kind:"weekday",key:calendarWeekdayKey(first,"Europe/Berlin")!.key,
    title:"Laufen",label:"Training",color:"",hidden:0};
  assert.deepEqual(applyCalendarRules([first,monday,tuesday,wrongTime,allDay],[inferred]).map(event=>event.title),
    ["Laufen","Laufen","Training","Training","Training"]);
  const legacy={...inferred,key:JSON.stringify(["Europe/Berlin","Mon","training"])};
  assert.equal(applyCalendarRules([wrongTime],[legacy])[0]?.title,"Laufen");
});
