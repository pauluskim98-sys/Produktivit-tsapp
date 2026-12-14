import test from "node:test";
import assert from "node:assert/strict";
import { addNotebookColumns, applyNotebookTemplate, defaultJournalTab, defaultNotebookLayout, defaultTodoTab, initialNotebookSession, moodBand, moodPresentation, notebookColumnKey, notebookFeatures, updateWeeklyNotebookLayout, weeklyNotebookLayout } from "../lib/notebook-layout.ts";
import { stepCalendarPeriod } from "../lib/calendar-interactions.ts";
import { notebookColumnParent, notebookPeriodKey, notebookPeriodOf, replaceNotebookPeriod, stepNotebookPeriod } from "../lib/notebook.ts";
import { decisionSticker, learningsSticker, isJournalKey, journalFieldKey, journalFreeLineKey, journalFieldsFor, journalFutureFieldsFor, journalHeftKey, journalLayoutKey, journalMoodKey, journalPageSections, journalPlacedKey, journalSectionCatalog, journalStickerKey, readJournalMood, readJournalMoodEntry, readJournalStickers, readPlacedStickers } from "../lib/journal-layout.ts";
import { updateJournalMood } from "../lib/journal-layout.ts";
import { parkedNoteTag } from "../lib/planner-day.ts";

test("fresh notebooks start with diary, calendar week, then a checklist", () => {
  const session=initialNotebookSession("week:2026-11-23");
  assert.deepEqual(session.tabs,[defaultJournalTab,"week:2026-11-23",defaultTodoTab]);
  assert.equal(session.active,defaultJournalTab);
  assert.equal(session.layouts[defaultJournalTab].kind,"journal");
  assert.equal(notebookFeatures(session.layouts[defaultTodoTab]).todo,true);
});

test("legacy notebook modes, combined features and column overrides resolve independently", () => {
  const weekly = { ...defaultNotebookLayout, kind:"weekly" as const };
  assert.deepEqual(notebookFeatures(weekly), {todo:false, weekdays:true, mood:false, lessons:false});
  const combined = { ...weekly, features:{todo:true, weekdays:true} };
  assert.deepEqual(notebookFeatures(combined), {todo:true, weekdays:true, mood:false, lessons:false});
  assert.deepEqual(notebookFeatures(combined, {id:"main",features:{todo:false}}), {todo:false, weekdays:true, mood:false, lessons:false});
});

test("mood tracking requires weekday columns", () => {
  const layout = {...defaultNotebookLayout, features:{mood:true}};
  assert.equal(notebookFeatures(layout).mood,false);
  assert.equal(notebookFeatures(layout,{id:"main",features:{weekdays:true}}).mood,true);
});

test("applying a template keeps note and column identities", () => {
  const layout = {...defaultNotebookLayout,title:"Vorhanden",columns:[{id:"main"},{id:"existing"}]};
  const source = {...defaultNotebookLayout,title:"Vorlage",columns:[{id:"other",title:"Neuer Spaltentitel"}]};
  const applied = applyNotebookTemplate(layout,source);
  assert.equal(applied.title,"Vorhanden");
  assert.equal(applied.columns[0].title,"Neuer Spaltentitel");
  assert.deepEqual(applied.columns.map(column=>column.id),["main","existing"]);
});

test("adding columns preserves manual widths and assigns only new columns flexible widths", () => {
  const columns = [{ id: "main", width: 240 }, { id: crypto.randomUUID() }];
  const next = addNotebookColumns(columns, 7);
  assert.deepEqual(next.slice(0, 2), columns);
  assert.equal(next.length, 7);
  assert.ok(next.slice(2).every(column => !Object.hasOwn(column, "width")));
  assert.equal(new Set(next.map(column => column.id)).size, 7);
});

test("extra columns have separate storage keys and valid, distinct calendar task tags", () => {
  const note = "week:2026-11-23";
  assert.equal(notebookColumnKey(note, "main"), note);
  const column = notebookColumnKey(note, crypto.randomUUID());
  assert.equal(notebookColumnParent(column), note);
  assert.notEqual(parkedNoteTag(column), parkedNoteTag(note));
  assert.ok(parkedNoteTag(column).length <= 40);
});


test("automatic weeks preserve existing Monday data and keep each week's new columns separate", () => {
  const first = weeklyNotebookLayout("week:2026-11-23");
  const next = weeklyNotebookLayout("week:2026-11-30");
  assert.equal(first.columns.length, 8);
  assert.equal(first.columns[0].planning, true);
  assert.equal(first.columns[1].id, "main");
  assert.notEqual(first.columns[2].id, next.columns[2].id);
  assert.equal(notebookFeatures(first).mood, true);
  assert.deepEqual(weeklyNotebookLayout("week:2026-11-23", first).columns, first.columns);
});

test("a shared weekly layout applies colors, sizes, and added columns without reusing another week's keys", () => {
  const first = weeklyNotebookLayout("week:2026-11-23");
  const second = weeklyNotebookLayout("week:2026-11-30");
  const shared = {
    ...first, color:"#c9e1bb",
    columns:addNotebookColumns(first.columns,9).map((column,index)=>index===2 ? {...column,width:180} : column),
  };
  const result = weeklyNotebookLayout("week:2026-11-30",second,shared);
  assert.equal(result.color,shared.color);
  assert.equal(result.columns[2].id,second.columns[2].id);
  assert.equal(result.columns[2].width,180);
  assert.notEqual(result.columns[8].id,shared.columns[8].id);
  assert.equal(weeklyNotebookLayout("week:2026-11-30",second,shared).columns[8].id,result.columns[8].id);
});

test("all columns can be removed from the shared weekly layout and added again", () => {
  const week = "week:2026-11-23";
  const first = weeklyNotebookLayout(week);
  const empty = updateWeeklyNotebookLayout(first,{...first, features:{weekdays:false,mood:false},columns:[]});
  const saved = JSON.parse(JSON.stringify(empty));
  assert.deepEqual(weeklyNotebookLayout(week,saved).columns, []);
  const next = weeklyNotebookLayout("week:2026-11-30",undefined,saved);
  assert.deepEqual(next.columns, []);
  assert.equal(notebookFeatures(next).weekdays,false);
  const added = updateWeeklyNotebookLayout(next,{...next,columns:addNotebookColumns(next.columns,1)});
  assert.equal(weeklyNotebookLayout(week,saved,added).columns.length,1);
  assert.equal(weeklyNotebookLayout(week,saved,added).columns[0].weekday,undefined);
});

test("removing the planning column and Monday leaves Tuesday attached to the correct note in other weeks", () => {
  const week = "week:2026-11-23";
  const otherWeek = "week:2026-11-30";
  const first = weeklyNotebookLayout(week);
  const legacy = {...defaultNotebookLayout, columns:[{id:"main"},{id:crypto.randomUUID()}]};
  const edited = updateWeeklyNotebookLayout(first,{...first,columns:first.columns.slice(2)});
  const other = weeklyNotebookLayout(otherWeek,legacy,edited);
  assert.equal(other.columns[0].id,legacy.columns[1].id);
  assert.equal(other.columns[0].weekday,1);
  const revised = updateWeeklyNotebookLayout(other,{...other,columns:other.columns.slice(1)});
  const restored = weeklyNotebookLayout(otherWeek,revised,edited);
  assert.equal(restored.columns[0].id,legacy.columns[1].id);
});

test("journal page overrides do not affect later dates; later defaults can also be empty",()=>{
  const first={id:crypto.randomUUID(),title:"Rückblick"};
  const second={id:crypto.randomUUID(),title:"Ideen"};
  const notes={
    [journalLayoutKey("2026-11-25")]:JSON.stringify({future:[first,second]}),
    [journalLayoutKey("2026-11-27")]:JSON.stringify({day:[second,first]}),
    [journalLayoutKey("2026-12-01")]:JSON.stringify({future:[]}),
  };
  assert.deepEqual(journalFieldsFor(notes,"2026-11-24"),[]);
  assert.deepEqual(journalFieldsFor(notes,"2026-11-26"),[first,second]);
  assert.deepEqual(journalFieldsFor(notes,"2026-11-27"),[second,first]);
  assert.deepEqual(journalFutureFieldsFor(notes,"2026-11-27"),[first,second]);
  assert.deepEqual(journalFieldsFor(notes,"2026-11-28"),[first,second]);
  assert.deepEqual(journalFieldsFor(notes,"2026-12-02"),[]);
});

test("journal stickers have separate reusable, per-day and notebook storage",()=>{
  const sticker={id:crypto.randomUUID(),title:"Ideen",color:"#b7d9f5",parent:decisionSticker.id};
  assert.deepEqual(readJournalStickers(JSON.stringify([decisionSticker,sticker,{...sticker,color:"invalid"}])),[sticker]);
  assert.deepEqual(readPlacedStickers(JSON.stringify([sticker.id,17,"invalid"])),[sticker.id]);
  assert.ok(isJournalKey(journalStickerKey));
  assert.ok(isJournalKey(journalHeftKey(sticker.id)));
  assert.ok(isJournalKey(journalPlacedKey("2026-11-27")));
  assert.equal(isJournalKey(journalPlacedKey("2026-02-31")),false);
  assert.equal(isJournalKey(journalHeftKey("invalid")),false);
});

test("journal notes use separate date-validated storage keys",()=>{
  const date="2026-11-27";
  assert.ok(isJournalKey(journalFieldKey(date,crypto.randomUUID())));
  assert.ok(isJournalKey(journalMoodKey(date)));
  assert.equal(isJournalKey(journalLayoutKey("2026-02-31")),false);
  assert.deepEqual(readJournalMood(date,JSON.stringify({date,score:0,reason:"Gut"})),{date,score:9,scale:10,reason:"Gut"});
  assert.equal(readJournalMood(date,"null"),undefined);
});

test("free text on a diary line survives independently of a sticker entry or mood rating",()=>{
  const date="2026-11-27";
  const freeLine=journalFreeLineKey(date,learningsSticker.id);
  assert.ok(isJournalKey(freeLine));
  assert.notEqual(freeLine,journalFieldKey(date,learningsSticker.id));
  const entry={date,score:null,reason:"Eine freie Zeile"};
  assert.deepEqual(readJournalMoodEntry(date,JSON.stringify(entry)),entry);
  assert.equal(readJournalMood(date,JSON.stringify(entry)),undefined);
});

test("the 10-point scale distinguishes new scores from legacy moods",()=>{
  const date="2026-11-27";
  for(const [old,score] of [9,6,4,2].entries()) {
    assert.equal(readJournalMood(date,JSON.stringify({date,score:old,reason:"alt"}))?.score,score);
  }
  for(const score of [1,3,7,10]) {
    const mood={date,score,scale:10,reason:"neu"} as const;
    assert.deepEqual(readJournalMood(date,JSON.stringify(mood)),mood);
    assert.match(moodPresentation(mood).label,new RegExp(`^${score}/10`));
  }
  assert.equal(readJournalMood(date,JSON.stringify({date,score:11,scale:10,reason:""})),undefined);
  assert.deepEqual([1,2,3,4,5,6,7,8,9,10].map(moodBand),[0,0,1,1,1,2,2,2,3,3]);
});

test("editing a long mood reason keeps the last selected score and vice versa",()=>{
  const date="2026-11-27";
  const reason='Mehrere "Zeilen"\n'.repeat(280);
  const rated=updateJournalMood(date,"",{score:7});
  const written=updateJournalMood(date,rated,{reason});
  assert.deepEqual(readJournalMood(date,written),{date,score:7,reason,scale:10});
  assert.equal(readJournalMood(date,updateJournalMood(date,written,{score:3}))?.reason,reason);
  assert.deepEqual(readJournalMoodEntry(date,updateJournalMood(date,written,{score:null})),{date,score:null,reason});
});

test("date preview scrolling steps across boundaries without changing the displayed period type",()=>{
  assert.equal(stepCalendarPeriod("2026-12-31","month",1),"2027-01-01");
  assert.equal(stepCalendarPeriod("2027-03-31","month",-1),"2027-02-01");
  assert.equal(stepCalendarPeriod("2024-02-29","year",1),"2025-01-01");
  assert.equal(stepCalendarPeriod("2027-01-03","week",1),"2027-01-04");
});

test("dated pads replace others of their own period without touching ordinary tabs",()=>{
  const date="2026-12-31";
  const week=notebookPeriodKey("week",date);
  const month=notebookPeriodKey("month",date);
  const year=notebookPeriodKey("year",date);
  const tabs=[defaultJournalTab,week,"2026-12-30",month,date,year,defaultTodoTab];
  assert.deepEqual(replaceNotebookPeriod(tabs,"2027-01-01"),[defaultJournalTab,week,"2027-01-01",month,year,defaultTodoTab]);
  assert.equal(notebookPeriodOf(defaultJournalTab),undefined);
  assert.equal(stepNotebookPeriod(week,"week",1),"week:2027-01-04");
  assert.equal(stepNotebookPeriod(month,"month",1),"month:2027-01-01");
  assert.equal(stepNotebookPeriod(year,"year",1),"year:2027-01-01");
  assert.equal(stepNotebookPeriod(date,"day",1),"2027-01-01");
});

test("the diary reserves two ending sections and shows other sections only when applicable",()=>{
  const start="2026-11-30", next="2026-12-01";
  const custom={id:crypto.randomUUID(),title:"Planung"};
  const optional={id:crypto.randomUUID(),title:"Skizzen",color:"#c9e1bb"};
  const notes={
    [start]:"Independent daily note",
    [journalLayoutKey(start)]:JSON.stringify({future:[custom,decisionSticker]}),
    [journalStickerKey]:JSON.stringify([optional]),
    [journalPlacedKey(start)]:JSON.stringify([optional.id]),
  };
  const catalog=journalSectionCatalog(notes);
  assert.equal(catalog.find(item=>item.id===custom.id)?.title,"Planung");
  assert.deepEqual(journalPageSections(notes,start,catalog).map(item=>item.id),[custom.id,optional.id,learningsSticker.id,decisionSticker.id]);
  assert.deepEqual(journalPageSections(notes,next,catalog).map(item=>item.id),[custom.id,learningsSticker.id,decisionSticker.id]);
});

test("journal mood points retain both lists, the rating and an older explanation", async () => {
  const { readJournalMood, readJournalMoodEntry, updateJournalMood } = await import("../lib/journal-layout.ts");
  const date="2026-12-04";
  let saved=updateJournalMood(date,"",{score:8,reason:"Bisheriger Text"});
  saved=updateJournalMood(date,saved,{points:{pro:["Zeit im Freien",""],contra:["Wenig Schlaf"]}});
  assert.equal(readJournalMood(date,saved)?.reason,"Bisheriger Text\n+ Zeit im Freien\n− Wenig Schlaf");
  saved=updateJournalMood(date,saved,{score:null});
  assert.equal(readJournalMood(date,saved),undefined);
  assert.deepEqual(readJournalMoodEntry(date,saved)?.points,{pro:["Zeit im Freien",""],contra:["Wenig Schlaf"]});
});

test("daily mood conclusions survive score changes and strong points sort first", async () => {
  const { readJournalMood, readJournalMoodEntry, updateJournalMood } = await import("../lib/journal-layout.ts");
  const date="2026-12-05";
  const points={pro:["Spaziergang",{text:"Gutes Gespräch",strong:true as const},"Kaffee"],
    contra:["Lärm",{text:"Wenig Schlaf",strong:true as const}]};
  const saved=updateJournalMood(date,"",{score:8,points,conclusion:"Morgen früher schlafen."});
  const updated=updateJournalMood(date,saved,{score:5});
  const entry=readJournalMoodEntry(date,updated);
  assert.equal(entry?.conclusion,"Morgen früher schlafen.");
  assert.deepEqual(entry?.points,{
    pro:[{text:"Gutes Gespräch",strong:true},"Spaziergang","Kaffee"],
    contra:[{text:"Wenig Schlaf",strong:true},"Lärm"],
  });
  assert.match(readJournalMood(date,updated)?.reason ?? "",/Fazit: Morgen früher schlafen\./);
  assert.equal(readJournalMoodEntry(date,updateJournalMood(date,updated,{score:null}))?.conclusion,"Morgen früher schlafen.");
  assert.equal(readJournalMoodEntry(date,updateJournalMood(date,"",{conclusion:"Ohne Wertung"}))?.conclusion,"Ohne Wertung");
});
