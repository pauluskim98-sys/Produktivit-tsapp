
import { accountRoute } from "@/lib/account-route";
import { db, getTodos, getEvents, transaction, USER } from "@/lib/db";
import { getLife } from "@/lib/life";
import { dateKey, isDateKey, addDays, parseDate } from "@/lib/dates";
import { journalStickerKey, isJournalKey } from "@/lib/journal-layout";
import { hasMatchingCalendarWeekday } from "@/lib/calendar/overrides";
import { recentReviewCutoff, reviewKey, isCompletedReviewWeek, type WeeklyReviewSnapshot } from "@/lib/period-review";
import { errorResponse, sameOrigin } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function localToday(zone: string) {
  try {
    const parts = new Intl.DateTimeFormat("sv-SE", {timeZone: zone || undefined, year:"numeric",month:"2-digit",day:"2-digit"});
    return parts.format(new Date());
  } catch {
    return dateKey(new Date());
  }
}
function prune(today: string) {
  db.prepare("DELETE FROM WeeklyReview WHERE archived=0 AND week<?").run(recentReviewCutoff(today));
}
function buildSnapshot(week: string, zone: string): WeeklyReviewSnapshot {
  const end = dateKey(addDays(parseDate(week), 6));
  const next = dateKey(addDays(parseDate(week), 7));
  const key = "week:" + week;
  const notes = db.prepare("SELECT date,content FROM DayNote WHERE userId=?").all(USER) as {date:string;content:string}[];
  const dayNotes = Object.fromEntries(notes.filter(({date}) => {
    if (date === key || (date.startsWith("note-column:") && date.endsWith(":" + key)) || date === journalStickerKey) return true;
    if (!isJournalKey(date)) return false;
    const day = date.slice(-10);
    return day <= end && (day >= week || date.startsWith("journal-layout:"));
  }).map(note => [note.date, note.content]));
  const allEvents = getEvents();
  let formatter: Intl.DateTimeFormat;
  try { formatter = new Intl.DateTimeFormat("sv-SE", {timeZone:zone || undefined, year:"numeric",month:"2-digit",day:"2-digit"}); }
  catch { formatter = new Intl.DateTimeFormat("sv-SE", {timeZone:"UTC", year:"numeric",month:"2-digit",day:"2-digit"}); }
  const dayInZone = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : formatter.format(new Date(date));
  const events = allEvents.filter(event => dayInZone(event.start) < next && dayInZone(event.end) >= week);
  const recurringEvents = events.filter(event=>event.seriesId || hasMatchingCalendarWeekday(allEvents,event,zone)).map(event=>event.id);
  return {todos:getTodos().filter(todo=>todo.plannedDate && todo.plannedDate >= week && todo.plannedDate <= end), events, dayNotes, recurringEvents, life:getLife()};
}
export const GET = accountRoute(async request => {
  const zone = new URL(request.url).searchParams.get("zone") || "";
  prune(localToday(zone));
  const archived = db.prepare("SELECT week FROM WeeklyReview WHERE archived=1 ORDER BY week DESC").all() as {week:string}[];
  return Response.json({archived:archived.map(row=>row.week)});
});

export const POST = accountRoute(async request => {
  try {
    sameOrigin(request);
    const {week, archive, timeZone} = await request.json();
    const zone = typeof timeZone === "string" ? timeZone.slice(0,80) : "";
    const today = localToday(zone);
    if (!isDateKey(week) || reviewKey({kind:"week", anchor:week}) !== "week:" + week || !isCompletedReviewWeek(week,today))
      throw new Error("Der Wochenrückblick ist erst nach Ende der Woche verfügbar.");
    return transaction(() => {
      prune(today);
      const existing = db.prepare("SELECT snapshot,archived FROM WeeklyReview WHERE week=?").get(week) as {snapshot:string;archived:number} | undefined;
      if (!existing && week < recentReviewCutoff(today)) return errorResponse(new Error("Dieser Wochenrückblick ist abgelaufen."),404);
      const snapshot = existing ? JSON.parse(existing.snapshot) as WeeklyReviewSnapshot : buildSnapshot(week,zone);
      const archived = archive === true || Boolean(existing?.archived);
      db.prepare("INSERT INTO WeeklyReview (week,snapshot,archived) VALUES (?,?,?) ON CONFLICT(week) DO UPDATE SET archived=MAX(archived,excluded.archived)")
        .run(week,JSON.stringify(snapshot),Number(archived));
      return Response.json({snapshot,archived});
    });
  } catch(error) {
    return errorResponse(error);
  }
});
