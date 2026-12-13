"use client";
import { useCallback, useEffect, useId, useState, useRef } from "react";
import {
  Archive,
  ArrowRight,
  Check,
  CheckCheck,
  Plus,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import type { AppState } from "@/lib/types";
import type { LifeState } from "@/lib/life";
import type { TaskColor } from "@/lib/task-colors";
import { dateKey, addDays, parseDate } from "@/lib/dates";
import { goalProgress, goalRange, goalTarget } from "@/lib/goals";
import { lifeTabs } from "@/lib/life-tabs";
import {
  dueReviews,
  nextReviewPeriod,
  isCompletedReviewWeek,
  type WeeklyReviewSnapshot,
  reviewKey,
  type ReviewPeriod,
} from "@/lib/period-review";
import { freeTime } from "@/lib/free-time";
import { notebookPeriodKey } from "@/lib/notebook";
import { journalFieldKey, journalFreeLineKey, journalMoodKey, journalPageKey, journalPageSections, journalSectionCatalog, readJournalMood } from "@/lib/journal-layout";
import { hasMatchingCalendarWeekday } from "@/lib/calendar/overrides";
import { readNoteLines } from "./planner-notepad";
import GoalsPanel from "./goals-panel";
import CategoryIcon from "./category-icon";
import { useDialog } from "./use-dialog";
const number = (v: number) =>
  v.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const format = (date: string) =>
  parseDate(date).toLocaleDateString("de-DE", {
    day: "numeric",
    month: "short",
  });
export default function PeriodReview({
  state,
  ready,
  onAdd,
  onArchive,
}: {
  state: AppState;
  ready: boolean;
  onArchive: (week:string)=>void;
  onAdd: (
    title: string,
    date: string,
    tags: string[],
    color?: TaskColor,
  ) => Promise<void>;
}) {
  const [periods, setPeriods] = useState<ReviewPeriod[]>([]),
    [index, setIndex] = useState(0),
    [automatic, setAutomatic] = useState(false);
  const [life, setLife] = useState<LifeState | null>(null),
    [error, setError] = useState("");
  const [category, setCategory] = useState("todo"),
    [title, setTitle] = useState(""),
    [busy, setBusy] = useState(false);
  const seen = useRef(new Set<string>());
  const [stored,setStored] = useState<{week:string;snapshot:WeeklyReviewSnapshot;archived:boolean}|null>(null);
  const [archiveError,setArchiveError]=useState("");
  const [archiveBusy,setArchiveBusy]=useState(false);
  const id = useId(),
    period = periods[index];
  const week = period?.kind === "week" ? reviewKey(period).slice(5) : "";
  const completedWeek = week && isCompletedReviewWeek(week,dateKey(new Date())) ? week : "";
  const storedWeek = stored?.week === completedWeek ? stored : null;
  const retrieveWeek = useCallback(async (week:string,archive=false)=>{
    const response=await fetch("/api/weekly-review",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({week,archive,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}),
    });
    const data=await response.json();
    if(!response.ok)throw new Error(data.error || "Wochenrückblick konnte nicht geladen werden.");
    return {week,snapshot:data.snapshot as WeeklyReviewSnapshot,archived:Boolean(data.archived)};
  },[]);
  useEffect(()=>{
    if(!completedWeek)return;
    let active=true;
    setArchiveError("");
    void retrieveWeek(completedWeek).then(value=>{if(active)setStored(value);})
      .catch(error=>{if(active)setArchiveError(error.message);});
    return ()=>{active=false;};
  },[completedWeek,retrieveWeek]);
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/life");
      if (!r.ok) throw new Error();
      setLife(await r.json());
      setError("");
    } catch {
      setError("Deine Ziele konnten nicht geladen werden.");
    }
  }, []);
  useEffect(() => {
    if (!ready) return;
    const check = () => {
      if (
        document.visibilityState === "hidden" ||
        document.querySelector('[role="dialog"]')
      )
        return;
      const due = dueReviews().filter((p) => {
        if (seen.current.has(reviewKey(p))) return false;
        try {
          return !localStorage.getItem(`lifemap-review:${reviewKey(p)}`);
        } catch {
          return true;
        }
      });
      if (due.length) {
        setAutomatic(true);
        setIndex(0);
        setPeriods(due);
      }
    };
    const open = (event: Event) => {
      setAutomatic(false);
      const { anchor = dateKey(new Date()), kind = "week" } =
        (event as CustomEvent).detail || {};
      setPeriods([
        {
          anchor,
          kind: kind === "month" || kind === "year" ? "month" : "week",
        },
      ]);
      setIndex(0);
    };
    const initial = setTimeout(check, 500);
    const retry = setInterval(check, 15000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("lifemap-review", open);
    return () => {
      clearTimeout(initial);
      clearInterval(retry);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("lifemap-review", open);
    };
  }, [ready]);
  useEffect(() => {
    if (!period) return;
    void load();
    window.addEventListener("raum-life-changed", load);
    window.addEventListener("raum-data-changed", load);
    return () => {
      window.removeEventListener("raum-life-changed", load);
      window.removeEventListener("raum-data-changed", load);
    };
  }, [!!period, load]);
  const close = useCallback(() => {
    const dueNow = new Set(dueReviews().map(reviewKey));
    for (const p of periods) {
      if (!automatic && !dueNow.has(reviewKey(p))) continue;
      seen.current.add(reviewKey(p));
      try {
        localStorage.setItem(`lifemap-review:${reviewKey(p)}`, "1");
      } catch {}
    }
    setPeriods([]);
    setStored(null);
    setArchiveError("");
    setTitle("");
  }, [periods, automatic]);
  useDialog(!!period, period ? reviewKey(period) : "");
  useEffect(() => {
    if (!period) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      }
    };
    document.addEventListener("keydown", escape, true);
    return () => document.removeEventListener("keydown", escape, true);
  }, [period, close]);
  if (!period) return null;
  const range = goalRange(period.anchor, period.kind),
    next = nextReviewPeriod(period),
    nextRange = goalRange(next, period.kind);
  const report = storedWeek?.snapshot ?? state;
  const reportLife = storedWeek?.snapshot.life ?? life;
  const tasks = report.todos.filter(
    (t) =>
      t.plannedDate &&
      (period.kind!=="week" || !t.seriesId) &&
      t.plannedDate >= range.start &&
      t.plannedDate <= range.end,
  );
  const done = tasks.filter((t) => t.done).length;
  const days: string[] = [];
  for (
    let d = parseDate(range.start);
    dateKey(d) <= range.end;
    d = addDays(d, 1)
  )
    days.push(dateKey(d));
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const recurringEvents = storedWeek ? new Set(storedWeek.snapshot.recurringEvents) : null;
  const reportEvents=report.events.filter(event=>!event.optional && (period.kind!=="week" ||
    (!event.seriesId && !(recurringEvents ? recurringEvents.has(event.id) : hasMatchingCalendarWeekday(state.events,event,zone)))));
  const reportTodos=period.kind==="week"?report.todos.filter(todo=>!todo.seriesId):report.todos;
  const time = freeTime(days, reportTodos, reportEvents);
  const noteText=(value:string|undefined)=>readNoteLines(value ?? "")
    .map(line=>[line.heading,line.text].filter(Boolean).join("\n")).join("\n").trim();
  const weekKey=notebookPeriodKey("week",period.anchor);
  const weekEntries=period.kind==="week"?Object.entries(report.dayNotes)
    .filter(([key])=>key===weekKey || (key.startsWith("note-column:") && key.endsWith(`:${weekKey}`)))
    .map(([key,value])=>({key,text:noteText(value)})).filter(item=>item.text):[];
  const journalCatalog=period.kind==="week"?journalSectionCatalog(report.dayNotes):[];
  const journalEntries=period.kind==="week"?days.map(day=>{
    const text=noteText(report.dayNotes[journalPageKey(day)]);
    const sections=journalPageSections(report.dayNotes,day,journalCatalog).flatMap(field=>{
      const body=noteText(report.dayNotes[journalFieldKey(day,field.id)] ?? report.dayNotes[journalFreeLineKey(day,field.id)]);
      return body?[{...field,body}]:[];
    });
    const mood=readJournalMood(day,report.dayNotes[journalMoodKey(day)] ?? "");
    return {day,text,sections,mood};
  }).filter(entry=>entry.text || entry.sections.length || entry.mood):[];
  const tabs = life ? lifeTabs(life) : [];
  const categories = reportLife
    ? [
        ...lifeTabs(reportLife)
          .filter(([key]) => !["food", "weather", "goals"].includes(key))
          .map(([id, name]) => ({ id, name })),
        ...(reportLife.goalCategories || []),
      ].filter((g) => !reportLife.hiddenGoalCategories?.includes(g.id))
    : [];
  const goals = reportLife
    ? categories.flatMap((g) => {
        const target = goalTarget(reportLife, g.id, period.kind, period.anchor);
        return target
          ? [
              {
                ...g,
                target,
                progress: goalProgress(
                  g,
                  target,
                  report.todos,
                  report.events,
                  range,
                  new Date(),
                  reportLife.rhythms,
                ),
              },
            ]
          : [];
      })
    : [];
  const reached = goals.filter(
    (g) => g.progress.completedPercent >= 100,
  ).length;
  const percent = goals.length
    ? Math.round(
        goals.reduce((sum, g) => sum + g.progress.completedPercent, 0) /
          goals.length,
      )
    : tasks.length
      ? Math.round((done / tasks.length) * 100)
      : 0;
  const nextTasks = state.todos.filter(
    (t) =>
      t.plannedDate &&
      t.plannedDate >= nextRange.start &&
      t.plannedDate <= nextRange.end,
  );
  const save = async (nextLife: LifeState) => {
    try {
      const r = await fetch("/api/life", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextLife),
      });
      if (!r.ok) throw new Error();
      setLife(await r.json());
      setError("");
      window.dispatchEvent(new Event("raum-life-changed"));
      return true;
    } catch {
      setError("Die Änderung konnte nicht gespeichert werden.");
      return false;
    }
  };
  return (
    <div
      className="period-review-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) close();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className="period-review-dialog"
        data-escape-layer
      >
        <header className="review-topline">
          <span>
            <Sparkles size={17} /> Dein Rückblick
          </span>
          <nav aria-label="Rückblick-Zeitraum">
            {periods.map((p, i) => (
              <button
                key={reviewKey(p)}
                aria-pressed={index === i}
                onClick={() => {
                  setIndex(i);
                  setTitle("");
                }}
              >
                {p.kind === "week" ? "Woche" : "Monat"}
              </button>
            ))}
          </nav>
          <button
            className="icon-button"
            data-initial-focus
            data-close
            aria-label="Rückblick schließen"
            disabled={busy}
            onClick={close}
          >
            <X size={19} />
          </button>
        </header>
        <div className="review-layout">
          <aside className="review-reflection">
            <span className="review-eyebrow">
              {format(range.start)} – {format(range.end)}
            </span>
            <h2 id={id}>
              {period.kind === "week" ? "Deine Woche." : "Dein Monat."}
              <br />
              <em>Schau, was bleibt.</em>
            </h2>
            <div
              className={`review-ring ${percent >= 100 ? "is-complete" : ""}`}
              role="img"
              aria-label={`${percent} Prozent Zielerreichung`}
              style={{
                background: `conic-gradient(var(--review-accent) ${percent}%, #ffffff19 0)`,
              }}
            >
              <div>
                <strong>
                  {percent}
                  <small>%</small>
                </strong>
                <span>{goals.length ? "Zielerreichung" : "erledigt"}</span>
              </div>
              {percent >= 100 && (
                <Check className="review-ring-check" size={24} />
              )}
            </div>
            <div className="review-metrics">
              <div>
                <CheckCheck size={16} />
                <strong>
                  {done}
                  <small> / {tasks.length}</small>
                </strong>
                <span>Aufgaben erledigt</span>
              </div>
              <div>
                <Target size={16} />
                <strong>
                  {reached}
                  <small> / {goals.length}</small>
                </strong>
                <span>Ziele erreicht</span>
              </div>
            </div>
            <p className="review-encouragement">
              {reached > 0
                ? `${reached === 1 ? "Ein Ziel erreicht." : `${reached} Ziele erreicht.`} Jeder Schritt zählt.`
                : tasks.length
                  ? "Du hast dir Zeit für deine Vorhaben genommen. Nimm mit, was dir gutgetan hat."
                  : "Ein neuer Anfang braucht keinen perfekten Plan. Was möchtest du dir als Nächstes vornehmen?"}
            </p>
            <div className="review-goal-results">
              {goals.map((g) => (
                <div key={g.id}>
                  <CategoryIcon id={g.id} />
                  <span>
                    {g.name}
                    <i>
                      <b style={{ width: `${g.progress.completedPercent}%` }} />
                    </i>
                  </span>
                  <small>
                    {number(g.progress.completed)} / {number(g.target.target)}{" "}
                    {g.target.unit === "hours" ? "h" : "×"}
                  </small>
                  {g.progress.completedPercent >= 100 && <Check size={13} />}
                </div>
              ))}
            </div>
            <div className="review-time">
              <span>{number(time.occupied)} h belegt</span>
              <span>{number(time.free)} h unverplant</span>
              <i>
                <b
                  style={{
                    width: `${time.available ? (time.occupied / time.available) * 100 : 0}%`,
                  }}
                />
              </i>
              <small>06–24 Uhr · Überschneidungen einmal gezählt</small>
            </div>
          </aside>
          <div className="review-next">
            {(weekEntries.length>0 || journalEntries.length>0) && <div className="review-written">
              {weekEntries.length>0 && <section><h3>Wochenpad</h3>
                {weekEntries.map(entry=><p key={entry.key}>{entry.text}</p>)}
              </section>}
              {journalEntries.length>0 && <section><h3>Tagebuch</h3>
                {journalEntries.map(entry=><article key={entry.day}>
                  <h4>{format(entry.day)}</h4>{entry.text && <p>{entry.text}</p>}
                  {entry.mood && <p><strong>Stimmung {entry.mood.score}/10</strong>{entry.mood.reason && ` · ${entry.mood.reason}`}</p>}
                  {entry.sections.map(field=><p key={field.id}><strong>{field.title}</strong>{" "}{field.body}</p>)}
                </article>)}
              </section>}
            </div>}
            <div className="review-next-heading">
              <span className="review-eyebrow">Dein nächstes Kapitel</span>
              <h3>
                {period.kind === "week"
                  ? "Die kommende Woche"
                  : "Der kommende Monat"}
              </h3>
              <p>
                {format(nextRange.start)} – {format(nextRange.end)} · Deine
                Vorgaben bleiben. Dein Fortschritt beginnt neu.
              </p>
            </div>
            {error && (
              <p role="alert" className="review-error">
                {error}{" "}
                <button onClick={() => void load()}>Erneut versuchen</button>
              </p>
            )}
            {life ? (
              <>
                <GoalsPanel
                  key={reviewKey(period)}
                  life={life}
                  tabs={tabs}
                  todos={state.todos}
                  events={state.events}
                  anchor={next}
                  save={save}
                  initialHorizon={period.kind}
                />
                <section className="review-task-planning">
                  <h4>Was möchtest du anpacken?</h4>
                  <div
                    className="review-category-tabs"
                    aria-label="Aufgabenkategorie"
                  >
                    {tabs
                      .filter(([id]) => !["goals", "weather"].includes(id))
                      .map(([id, name]) => (
                        <button
                          key={id}
                          aria-pressed={category === id}
                          onClick={() => setCategory(id)}
                        >
                          <CategoryIcon id={id} size={13} />
                          {name}
                        </button>
                      ))}
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!title.trim() || busy) return;
                      setBusy(true);
                      try {
                        await onAdd(
                          title.trim(),
                          next,
                          [
                            ...(category === "todo" ? [] : [`c:${category}`]),
                            `h:${period.kind}`,
                          ],
                          life.tabSettings[category]?.defaultColor,
                        );
                        setTitle("");
                        setError("");
                      } catch {
                        setError(
                          "Die Aufgabe konnte nicht gespeichert werden.",
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <input
                      aria-label="Aufgabe für den nächsten Zeitraum"
                      placeholder="Eine Aufgabe für deinen nächsten Schritt …"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      maxLength={500}
                      disabled={busy}
                    />
                    <button
                      aria-label="Aufgabe im nächsten Zeitraum hinzufügen"
                      disabled={!title.trim() || busy}
                    >
                      <Plus size={18} />
                    </button>
                  </form>
                  <div className="review-next-tasks">
                    {nextTasks.map((t) => (
                      <div key={t.id}>
                        <CategoryIcon
                          id={
                            t.tags
                              .find((tag) => tag.startsWith("c:"))
                              ?.slice(2) || "todo"
                          }
                          size={12}
                        />
                        <span>{t.title}</span>
                        <small>
                          {format(t.plannedDate!)}
                          {t.time ? ` · ${t.time}` : ""}
                        </small>
                        {t.done && <Check size={12} />}
                      </div>
                    ))}
                  </div>
                </section>
              </>
            ) : (
              !error && <p>Ziele werden geladen …</p>
            )}
            {archiveError && <p className="review-error" role="alert">{archiveError}</p>}
            <footer>
              {completedWeek ? <button type="button" className="review-archive" disabled={archiveBusy || !!storedWeek?.archived}
                onClick={async()=>{
                  setArchiveBusy(true);setArchiveError("");
                  try {
                    const value=await retrieveWeek(completedWeek,true);
                    setStored(value);
                    onArchive(completedWeek);
                  } catch(error) {
                    setArchiveError((error as Error).message);
                  } finally {
                    setArchiveBusy(false);
                  }
                }}><Archive size={15}/> {storedWeek?.archived ? "Archiviert" : "Archivieren"}</button> :
                <span>Alles wird automatisch gespeichert.</span>}
              <button className="primary" disabled={busy} onClick={close}>
                Bereit für Neues <ArrowRight size={15} />
              </button>
            </footer>
          </div>
        </div>
      </section>
    </div>
  );
}
