import test from "node:test";
import assert from "node:assert/strict";
import { appointmentTemplates, applyTaskTemplate, templateSettings } from "../lib/task-templates.ts";
import { TASK_COLORS, TASK_COLOR_FAMILIES, TASK_COLOR_HEX, taskColorFamily, taskColorForKey, taskColorVariants } from "../lib/task-colors.ts";
import { validTodo } from "../lib/validation.ts";
import type { Todo } from "../lib/types.ts";

const task: Todo = { id: "new-task", title: "", description: "", notes: "", done: false, priority: "none", plannedDate: "2026-11-21", time: "14:30", duration: 45, deadline: null, tags: [], subtasks: [], position: 3, createdAt: "2026-11-21" };
const settings = { color: "blue" as const, description: "Bücher mitbringen", plannedDate: "2026-10-01", time: "09:00", duration: 90, subtasks: [{ id: "old", title: "Lesen", done: true }] };

test("a selected calendar cell wins over template scheduling while appearance is reused", () => {
  const result = applyTaskTemplate(task, { category: "learning", title: "Lernen", uses: 2, settings }, true);
  assert.equal(result.plannedDate, task.plannedDate);
  assert.equal(result.time, task.time);
  assert.equal(result.duration, task.duration);
  assert.equal(result.color, "blue");
  assert.equal(result.description, settings.description);
  assert.equal(result.id, task.id);
  assert.equal(result.subtasks[0].done, false);
  assert.notEqual(result.subtasks[0].id, "old");
  assert.ok(result.tags.includes("c:learning"));
});

test("without a chosen cell templates supply scheduling; old title-only templates still work", () => {
  assert.equal(applyTaskTemplate(task, { category: "learning", title: "Lernen", uses: 1, settings }, false).time, "09:00");
  const legacy = applyTaskTemplate(task, { category: "learning", title: "Lernen", uses: 1 }, true);
  assert.equal(legacy.title, "Lernen");
  assert.equal(legacy.time, task.time);
});

test("templates discard instance identity and notepad placement", () => {
  const saved = templateSettings({ ...task, tags: ["c:learning", "stored", "note-origin:x", "auto:day"] });
  assert.equal(saved.id, undefined);
  assert.equal(saved.done, undefined);
  assert.deepEqual(saved.tags, ["c:learning"]);
});

test("appointment suggestions count the last 14 days, retain two months, and count a series once",()=>{
  const rows=[
    {id:"1",title:"Lernen",createdAt:"2026-12-01T10:00:00Z",settings:{description:"alt"}},
    {id:"2",title:"lernen",createdAt:"2026-12-02T10:00:00Z",settings:{description:"zuletzt"}},
    {id:"3",title:"Laufen",createdAt:"2026-12-08T10:00:00Z",seriesId:"sport",settings:{}},
    {id:"4",title:"Laufen",createdAt:"2026-12-08T10:00:00Z",seriesId:"sport",settings:{}},
    {id:"5",title:"Lektion",createdAt:"2026-10-12T10:00:00Z",settings:{}},
    {id:"6",title:"Alt",createdAt:"2026-10-10T10:00:00Z",settings:{}},
  ];
  const suggestions=appointmentTemplates(rows,new Date("2026-12-11T12:00:00Z"));
  assert.deepEqual(suggestions.map(row=>[row.title,row.uses]),[["lernen",2],["Laufen",1],["Lektion",0]]);
  assert.equal(suggestions[0].settings?.description,"zuletzt");
  assert.equal(suggestions[0].category,"");
});

test("a marked title fragment gathers matching titles and is retained when reused",()=>{
  const rows=[
    {id:"1",title:"Studio: Kraft (A) morgens",createdAt:"2026-09-10T10:00:00Z",settings:{suggestionCore:"Kraft (A)"}},
    {id:"2",title:"KRAFT (A) – Rücken",createdAt:"2026-12-01T10:00:00Z",settings:{}},
    {id:"3",title:"Training Kraft (A)",createdAt:"2026-12-02T10:00:00Z",seriesId:"r",settings:{suggestionCore:"Kraft (A)"}},
    {id:"4",title:"Training Kraft (A) später",createdAt:"2026-12-02T10:00:00Z",seriesId:"r",settings:{}},
    {id:"5",title:"Krafttraining",createdAt:"2026-12-09T10:00:00Z",settings:{}},
  ];
  const suggestions=appointmentTemplates(rows,new Date("2026-12-11T12:00:00Z"));
  assert.deepEqual(suggestions.map(row=>[row.title,row.uses]),[["Kraft (A)",2],["Krafttraining",1]]);
  const reused=applyTaskTemplate(task,suggestions[0],true);
  assert.equal(reused.title,"Kraft (A)");
  assert.equal(reused.suggestionCore,"Kraft (A)");
  assert.equal(validTodo({...reused,title:"Kraft (A) – Schultern"}).suggestionCore,"Kraft (A)");
  assert.equal(validTodo({...reused,title:"Ein anderer Termin"}).suggestionCore,undefined);
  assert.equal(appointmentTemplates([rows[0],rows[1]],new Date("2026-12-11T12:00:00Z"))[0].title,"Kraft (A)");
});

test("appointment suggestions reuse only title, color, location and travel for a drawn slot",()=>{
  const result=applyTaskTemplate(task,{category:"learning",title:"Lernen",uses:2,source:"appointment",
    settings:{...settings,deadline:"2026-10-02",location:"Bibliothek",travelBefore:20,travelAfter:15,travelMode:"bike",
      notes:"Alt",priority:"high",reminder:true,tags:["c:learning"]}},true);
  assert.deepEqual(result,{...task,title:"Lernen",color:"blue",location:"Bibliothek",travelBefore:20,travelAfter:15,travelMode:"bike"});
});

test("an appointment started by clicking a slot may reuse the suggested duration",()=>{
  const suggestion={category:"",title:"Lernen",uses:2,source:"appointment" as const,settings};
  assert.equal(applyTaskTemplate(task,suggestion,true,true).duration,90);
  assert.equal(applyTaskTemplate(task,{...suggestion,settings:{}},true,true).duration,task.duration);
  assert.equal(applyTaskTemplate(task,suggestion,false).duration,task.duration);
});

test("appointment color families keep number shortcuts and save their shades", () => {
  assert.ok(TASK_COLOR_FAMILIES.length > 10);
  assert.deepEqual(Array.from("1234567890",taskColorForKey),
    ["green","blue","purple","orange","pink","red","yellow","teal","indigo","slate"]);
  for (const family of TASK_COLOR_FAMILIES) {
    const variants=taskColorVariants(family);
    assert.equal(variants[0],family);
    assert.equal(new Set(variants.map(color=>TASK_COLOR_HEX[color])).size,variants.length);
    for(const color of variants){
      assert.equal(taskColorFamily(color),family);
      assert.match(TASK_COLOR_HEX[color],/^#[0-9a-f]{6}$/);
      assert.ok(TASK_COLORS[color]);
      assert.equal(validTodo({...task,title:"Termin",color}).color,color);
    }
  }
  assert.throws(()=>validTodo({...task,title:"Termin",color:"blue-invalid"}));
});
