import test from "node:test";
import assert from "node:assert/strict";
import { applyTaskTemplate, templateSettings } from "../lib/task-templates.ts";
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
