
import { accountRoute } from "@/lib/account-route";
import { db, transaction, USER } from "@/lib/db";
import { describeJournalMood, isJournalKey, journalMoodReasonLimit, readJournalMoodEntry } from "@/lib/journal-layout";
import { isDateKey } from "@/lib/dates";
import { periodRange } from "@/lib/calendar-interactions";
import { sameOrigin, errorResponse } from "@/lib/validation";
import { dayHeaderNoteKey, isNotebookFolder, notebookFolder, notebookColumnParent } from "@/lib/notebook";

function validNote(date: unknown, content: unknown): asserts date is string {
  const parent = typeof date === "string" ? notebookColumnParent(date) : undefined;
  const headerDate = typeof date === "string" && date.startsWith(dayHeaderNoteKey("")) ? date.slice(dayHeaderNoteKey("").length) : null;
  const moodDate = typeof date === "string" && date.startsWith("journal-mood:") ? date.slice("journal-mood:".length) : null;
  const moodEntry = moodDate && typeof content === "string" ? readJournalMoodEntry(moodDate,content) : undefined;
  const longMoodEntry = isDateKey(moodDate) && typeof content === "string" && content.length>10000 &&
    content.length<=journalMoodReasonLimit*6+7100 && !!moodEntry && describeJournalMood(moodEntry).length<=journalMoodReasonLimit;
  if (typeof date !== "string" || (date !== "inbox" && date !== "storage" && !isJournalKey(date) &&
    !isDateKey(headerDate) && !periodRange(date) && !notebookFolder(date) && !isNotebookFolder(date) &&
    !(parent && (periodRange(parent) || notebookFolder(parent)))) ||
    typeof content !== "string" || (content.length > 10000 && !longMoodEntry))
    throw new Error("Ungültige Tagesnotiz.");
}
function writeNote(date:string,content:string) {
  db.prepare(
    "INSERT INTO DayNote (date,userId,content) VALUES (?,?,?) ON CONFLICT(date) DO UPDATE SET content=excluded.content",
  ).run(date, USER, content);
}
async function handlePOST(request: Request) {
  try {
    sameOrigin(request);
    const body = await request.json();
    if (body.changes !== undefined) {
      if (!Array.isArray(body.changes) || !body.changes.length || body.changes.length > 64)
        throw new Error("Ungültige Notizauswahl.");
      transaction(()=>{
        const seen=new Set<string>();
        const read=db.prepare("SELECT content FROM DayNote WHERE date=? AND userId=?");
        for (const {date,before,content} of body.changes) {
          validNote(date,content);
          if(seen.has(date) || typeof before!=="string" || (read.get(date,USER)?.content ?? "")!==before)
            throw new Error("Die Notizen wurden inzwischen geändert. Bitte versuche es erneut.");
          seen.add(date);
          writeNote(date,content);
        }
      });
    } else {
      validNote(body.date,body.content);
      writeNote(body.date,body.content);
    }
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
export const POST = accountRoute(handlePOST);
