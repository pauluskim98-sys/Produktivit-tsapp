import test from "node:test";
import assert from "node:assert/strict";
import { addChecklistBoxAtCaret, finishChecklistLine, splitNotebookLine, withoutChecklistBox } from "../lib/note-format.ts";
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

test("Ctrl+X boxes only the line at the caret and preserves neighboring text and styles",()=>{
  const result=addChecklistBoxAtCaret({
    text:"Vorher\nTermin\nDanach",box:false,plain:true,
    runs:[{text:"Vorher\n",bold:true},{text:"Termin\nDanach",italic:true}],
  },9);
  assert.equal(result?.checkboxIndex,1);
  assert.equal(result?.caret,2);
  assert.deepEqual(result?.rows.map(({text,box,runs})=>[text,box,runs]),[
    ["Vorher",false,[{text:"Vorher",bold:true}]],
    ["Termin",true,[{text:"Termin",italic:true}]],
    ["Danach",false,[{text:"Danach",italic:true}]],
  ]);
});

test("Ctrl+X creates a checkbox on an empty caret line without duplicating an existing box",()=>{
  assert.equal(addChecklistBoxAtCaret({text:"Erste\nZweite",box:true},3),null);
  const result=addChecklistBoxAtCaret({text:"Erste\n\nLetzte",box:true,done:true},6);
  assert.equal(result?.caret,0);
  assert.deepEqual(result?.rows.map(({text,box,done})=>[text,box,done]),[
    ["Erste",true,true],["",true,false],["Letzte",false,undefined],
  ]);
});

test("plain Enter uses the same formatted split without inserting a checkbox", () => {
  const rows=splitNotebookLine([{text:"Alpha Beta",box:false,runs:[{text:"Alpha ",bold:true},{text:"Beta",italic:true}]}],0,5,6);
  assert.deepEqual(rows.map(({text,box,runs})=>[text,box,runs]),[
    ["Alpha",false,[{text:"Alpha",bold:true}]],["Beta",false,[{text:"Beta",italic:true}]],
  ]);
});
