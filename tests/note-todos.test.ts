import test from "node:test";
import assert from "node:assert/strict";
import { finishChecklistLine, withoutChecklistBox } from "../lib/note-format.ts";
import { notePeriod, putInNoteTodo, waitingNoteTodo } from "../lib/note-todos.ts";
import { tabEmoji } from "../lib/tab-emoji.ts";
import type { Todo } from "../lib/types.ts";

test("unfinished calendar to-dos return only after their scheduled day", () => {
  const todo = { tags: ["note-todo:week"], plannedDate: "2026-11-06", done: false };
  assert.equal(waitingNoteTodo(todo, "2026-11-06"), false);
  assert.equal(waitingNoteTodo(todo, "2026-11-07"), true);
  assert.equal(waitingNoteTodo({ ...todo, done: true }, "2026-11-07"), false);
  assert.equal(waitingNoteTodo({ ...todo, tags: [] }, "2026-11-07"), false);
});

test("moving a task to a board cell clears its previous scheduling tags", () => {
  const todo = { tags: ["note-todo:week", "h:week", "d:2026-11-06", "auto:day", "work"], plannedDate: "2026-11-06", time: "13:00" } as Todo;
  const moved = putInNoteTodo(todo, "month", true, 2);
  assert.equal(notePeriod(moved), "month");
  assert.equal(moved.priority, "high");
  assert.equal(moved.position, 2);
  assert.equal(moved.plannedDate, null);
  assert.equal(moved.time, "");
  assert.deepEqual(moved.tags, ["work", "note-todo:month"]);
});

test("tab symbols accept a single emoji including joined and modified forms", () => {
  for (const emoji of ["🎨", "👩🏽‍💻", "🇩🇪", "1️⃣"]) assert.equal(tabEmoji(emoji), true);
  for (const value of ["🎨🎓", "A", "<svg>", ""]) assert.equal(tabEmoji(value), false);
});

test("removing a checkbox preserves the line text and its formatting", () => {
  const row = {text:"Besorgung",box:true,done:true,runs:[{text:"Besorgung",bold:true}]};
  assert.deepEqual(withoutChecklistBox(row),{...row,box:false,done:false,plain:true});
});

test("Enter keeps older empty rows and creates one new checkbox", () => {
  const rows = [
    {text:"",box:true},
    {text:"",box:false,plain:true},
    {text:"Termin",box:true},
    {text:" ",box:true},
  ];
  const result=finishChecklistLine(rows,1,0,0);
  assert.deepEqual(result.map(({text,box,plain})=>[text,box,plain]),[
    ["",false,true],["",false,true],["",true,undefined],["Termin",true,undefined],[" ",false,true],
  ]);
});

test("Enter inside a formatted item preserves both text fragments", () => {
  const result=finishChecklistLine([
    {text:"Erste Zweite",box:true,runs:[{text:"Erste ",bold:true},{text:"Zweite",italic:true}]},
  ],0,5,6);
  assert.deepEqual(result.map(({text,box,runs})=>[text,box,runs]),[
    ["Erste",true,[{text:"Erste",bold:true}]],["Zweite",true,[{text:"Zweite",italic:true}]],
  ]);
});
