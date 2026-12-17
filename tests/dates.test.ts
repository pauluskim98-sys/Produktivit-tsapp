import test from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  dateKey,
  futureAppointmentDistance,
  isDateKey,
  journalDayHeading,
  monday,
  parseDate,
  relativeCalendarDay,
  weekNumber,
} from "../lib/dates.ts";
test("ISO-Wochen über den Jahreswechsel", () => {
  assert.equal(weekNumber(parseDate("2021-01-01")), 53);
  assert.equal(dateKey(monday(parseDate("2021-01-01"))), "2020-12-28");
  assert.equal(weekNumber(parseDate("2026-10-09")), 41);
});
test("search countdown counts calendar days and spells out whole weeks and their remainder",()=>{
  assert.equal(relativeCalendarDay("2026-03-29","2026-03-28"),"Morgen");
  assert.equal(relativeCalendarDay("2026-04-04","2026-03-28"),"in 1 Woche");
  assert.equal(relativeCalendarDay("2026-04-05","2026-03-28"),"in 1 Woche und 1 Tag");
  assert.equal(relativeCalendarDay("2026-03-26","2026-03-28"),"vor 2 Tagen");
  assert.equal(relativeCalendarDay("2026-03-28","2026-03-28"),"Heute");
});
test("Kalendertage bleiben bei Sommerzeitwechsel stabil", () => {
  assert.equal(dateKey(addDays(parseDate("2026-03-28"), 1)), "2026-03-29");
  assert.equal(dateKey(addDays(parseDate("2026-10-24"), 1)), "2026-10-25");
  assert.ok(isDateKey("2028-02-29"));
  assert.ok(!isDateKey("2026-02-29"));
  assert.ok(!isDateKey("2026-13-01"));
});

test("calendar hover counts down only beyond two weeks, including DST and year boundaries",()=>{
  assert.equal(futureAppointmentDistance("2026-12-29","2026-12-15"),"");
  assert.equal(futureAppointmentDistance("2026-12-30","2026-12-15"),"in 2 Wochen und 1 Tag");
  assert.equal(futureAppointmentDistance("2027-01-05","2026-12-15"),"in 3 Wochen");
  assert.equal(futureAppointmentDistance("2026-04-14","2026-03-28"),"in 2 Wochen und 3 Tagen");
  assert.equal(futureAppointmentDistance("2026-11-19","2026-12-15"),"");
  assert.equal(futureAppointmentDistance(null,"2026-12-15"),"");
});

test("journal headings give a weekday and relative calendar week", () => {
  const today = "2026-12-04";
  assert.deepEqual(journalDayHeading("2026-12-04",today),{weekday:"Freitag",context:"",relative:true});
  assert.equal(journalDayHeading("2026-11-29",today).context,"letzte Woche");
  assert.equal(journalDayHeading("2026-11-17",today).context,"vor 2 Wochen");
  assert.equal(journalDayHeading("2026-12-08",today).context,"nächste Woche");
  assert.equal(journalDayHeading("2026-12-15",today).context,"übernächste Woche");
  assert.equal(journalDayHeading("2026-12-22",today).context,"in 3 Wochen");
  assert.equal(journalDayHeading("2027-01-19",today).context,"in 7 Wochen");
});
test("journal headings use the week within the month from eight weeks away", () => {
  assert.deepEqual(journalDayHeading("2027-01-26","2026-12-04"),{weekday:"Dienstag",context:"4. Woche Januar",relative:false});
  assert.deepEqual(journalDayHeading("2026-01-13","2026-12-04"),{weekday:"Dienstag",context:"2. Woche Januar",relative:false});
  assert.deepEqual(journalDayHeading("2027-03-09","2026-12-04"),{weekday:"Dienstag",context:"2. Woche März",relative:false});
  assert.deepEqual(journalDayHeading("2026-10-06","2026-12-04"),{weekday:"Dienstag",context:"1. Woche Oktober",relative:false});
});
