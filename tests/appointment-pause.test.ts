
import test from "node:test";
import assert from "node:assert/strict";
import { pauseAppointment } from "../lib/calendar/appointment-pause.ts";
import { eventTimeBlocks, importedEventPause, readEventDetails } from "../lib/calendar/event-edit.ts";
import type { CalendarEvent, Todo } from "../lib/types.ts";

const day = "2026-12-11";
const todo: Todo = {
  id:"meeting", title:"Lernen", plannedDate:day, time:"11:00", duration:120,
  travelBefore:15, travelAfter:20, description:"Terminnotiz", notes:"", color:"purple",
  priority:"none", done:false, deadline:null, tags:[], subtasks:[], position:0, createdAt:day+"T08:00:00.000Z",
};
test("an appointment gap leaves two colored blocks and retains travel only at the outer edges", () => {
  const [head,tail]=pauseAppointment([todo],[day],"11:30",30,todo.id);
  assert.deepEqual([head.before.time,head.before.duration,head.before.travelBefore,head.before.travelAfter],["11:00",30,15,0]);
  assert.deepEqual([tail.before.time,tail.before.duration,tail.before.travelBefore,tail.before.travelAfter],["12:00",60,0,20]);
  assert.equal(tail.before.color,todo.color);
  assert.equal(tail.before.description,todo.description);
  assert.equal(head.after,todo);
  assert.equal(tail.after,null);
  assert.throws(()=>pauseAppointment([todo],[day],"10:00",240,todo.id),/übrig/);
});
test("imported breaks validate, merge, and leave the original event intact",()=>{
  const start = new Date(day+"T11:00:00").valueOf();
  const event:CalendarEvent={id:"imported",connectionId:"outside",title:"Lernen",location:"",description:"",allDay:false,
    start:new Date(start).toISOString(),end:new Date(start+120*60000).toISOString()};
  const first=importedEventPause(event,day,"11:30",15);
  const extended=importedEventPause({...event,breaks:first},day,"11:45",15);
  assert.deepEqual(readEventDetails({breaks:extended}).breaks,[{start:30,end:60}]);
  assert.deepEqual(eventTimeBlocks({...event,breaks:extended}).map(block=>[(block.start-start)/60000,(block.end-start)/60000]),[[0,30],[60,120]]);
  assert.throws(()=>readEventDetails({breaks:[{start:-5,end:5}]}),/Terminpause/);
});
