import { accountRoute } from "@/lib/account-route";
import { getLife, saveLife } from "@/lib/life";
import { trackMeals } from "@/lib/meal-tracking";
import { applyHistoryDelta } from "@/lib/history-delta";
import { dateKey } from "@/lib/dates";
import { isDeepStrictEqual } from "node:util";
import { repeatDates } from "@/lib/repeat";
import {
  db,
  getTodos,
  putTodo,
  rememberAppointmentTemplate,
  transaction,
  USER,
  getMessages,
  addMessage,
} from "@/lib/db";
import { validTodo, sameOrigin, errorResponse } from "@/lib/validation";
export const runtime = "nodejs";
async function handlePost(request: Request) {
  try {
    sameOrigin(request);
    const body = await request.json();
    if (body.action === "undo" || body.action === "batch") {
      if (!Array.isArray(body.changes) || body.changes.length > 10000)
        throw new Error("Ungültige Änderung.");
      const todos = getTodos();
      const changes = body.changes.map(
        (c: {
          id: string;
          before: unknown;
          after: unknown;
          messages?: { role: string; content: string }[];
        }) => {
          if (
            typeof c.id !== "string" ||
            !isDeepStrictEqual(
              todos.find((t) => t.id === c.id) || null,
              c.after,
            )
          )
            throw new Error(
              "Diese Aufgabe wurde inzwischen geändert. Rückgängig ist dafür nicht mehr möglich.",
            );
          const before = c.before === null ? null : validTodo(c.before);
          if (before && before.id !== c.id)
            throw new Error("Ungültige Änderung.");
          return { ...c, before };
        },
      );
      const deletedMany = changes
        .filter((c: { before: unknown }) => c.before === null)
        .map((c: { id: string }) => ({
          id: c.id,
          messages: getMessages(c.id),
        }));
      const life = body.lifeChange
        ? applyHistoryDelta(
            getLife(),
            body.lifeChange.after,
            body.lifeChange.before,
          )
        : null;
      transaction(() => {
        if (life) saveLife(life);
        for (const c of changes) {
          if (c.before) {
            putTodo(c.before);
            if (c.after === null)
              for (const m of (c.messages || []).slice(0, 200)) {
                if (
                  ["user", "assistant"].includes(m.role) &&
                  typeof m.content === "string" &&
                  m.content.length <= 30000
                )
                  addMessage(c.id, m.role as "user" | "assistant", m.content);
              }
          } else {
            const previous=todos.find(todo=>todo.id===c.id);
            if(previous)rememberAppointmentTemplate(previous);
            db.prepare("DELETE FROM Todo WHERE id=? AND userId=?").run(
              c.id,
              USER,
            );
          }
        }
      });
      return Response.json({ todos: getTodos(), deletedMany });
    } else if (body.action === "createMany") {
      if (
        !Array.isArray(body.todos) ||
        body.todos.length < 1 ||
        body.todos.length > 366
      )
        throw new Error("Bitte höchstens 366 Tage wählen.");
      const todos = body.todos.map(validTodo);
      const existing = new Set(getTodos().map((t) => t.id));
      const ids = new Set(todos.map((t: ReturnType<typeof validTodo>) => t.id));
      if (
        ids.size !== todos.length ||
        todos.some((t: ReturnType<typeof validTodo>) => existing.has(t.id))
      )
        throw new Error("Diese Termine existieren bereits.");
      const source = body.source ? validTodo(body.source) : null;
      if (
        source &&
        (!existing.has(source.id) ||
          !source.seriesId ||
          todos.some(
            (t: ReturnType<typeof validTodo>) => t.seriesId !== source.seriesId,
          ))
      )
        throw new Error("Ungültige Termingruppe.");
      transaction(() => {
        if (source) putTodo(source);
        for (const todo of todos) putTodo(todo);
      });
    } else if (body.action === "save") {
      const todo = validTodo(body.todo);
      transaction(() => putTodo(todo));
    } else if (body.action === "repeat") {
      const existing = getTodos().find((t) => t.id === body.id);
      const todo = body.todo ? validTodo(body.todo) : existing;
      if (body.todo && (!existing || todo?.id !== existing.id))
        throw new Error("Aufgabe nicht gefunden.");
      if (!todo?.plannedDate)
        throw new Error("Zuerst einen Tag für die Aufgabe wählen.");
      const dates = repeatDates(todo.plannedDate, body.weekdays, body.weeks, body.interval);
      let created = 0;
      transaction(() => {
        todo.seriesId = todo.seriesId || todo.id;
        putTodo(todo);
        for (const date of dates) {
          if (
            db
              .prepare(
                "SELECT 1 FROM RepeatInstance WHERE sourceId=? AND date=?",
              )
              .get(todo.seriesId, date) ||
            getTodos().some(
              (t) => t.seriesId === todo.seriesId && t.plannedDate === date,
            )
          )
            continue;
          const id = crypto.randomUUID();
          putTodo({
            ...todo,
            id,
            plannedDate: date,
            done: false,
            createdAt: new Date().toISOString(),
            subtasks: todo.subtasks.map((s) => ({
              ...s,
              id: crypto.randomUUID(),
              done: false,
            })),
          });
          db.prepare(
            "INSERT INTO RepeatInstance(sourceId,date,todoId) VALUES (?,?,?)",
          ).run(todo.seriesId, date, id);
          created++;
        }
      });
      return Response.json({ todos: getTodos(), created });
    } else if (body.action === "schedule") {
      const todo = getTodos().find((t) => t.id === body.id);
      if (!todo) throw new Error("Aufgabe nicht gefunden.");
      const updated = validTodo({
        ...todo,
        plannedDate: body.plannedDate,
        time: body.time,
        duration: body.duration,
      });
      transaction(() => putTodo(updated));
    } else if (body.action === "deleteSeries") {
      const todos = getTodos(),
        source = todos.find((t) => t.id === body.id);
      if (!source?.seriesId || !["all", "following"].includes(body.scope))
        throw new Error("Termingruppe nicht gefunden.");
      const affected = todos.filter(
        (t) =>
          t.seriesId === source.seriesId &&
          (body.scope === "all" ||
            (t.plannedDate || "") >= (source.plannedDate || "")),
      );
      const deletedMany = affected.map((t) => ({
        id: t.id,
        messages: getMessages(t.id),
      }));
      transaction(() => {
        for (const t of affected) {
          rememberAppointmentTemplate(t);
          db.prepare("DELETE FROM Todo WHERE id=? AND userId=?").run(
            t.id,
            USER,
          );
        }
      });
      return Response.json({ todos: getTodos(), deletedMany });
    } else if (body.action === "delete") {
      const todo = getTodos().find((t) => t.id === body.id);
      if (!todo)
        return Response.json(
          { error: "Aufgabe nicht gefunden." },
          { status: 404 },
        );
      const messages = getMessages(todo.id);
      transaction(()=>{
        rememberAppointmentTemplate(todo);
        db.prepare("DELETE FROM Todo WHERE id = ? AND userId = ?").run(todo.id,USER);
      });
      return Response.json({ todos: getTodos(), deleted: todo, messages });
    } else if (body.action === "restore") {
      const todo = validTodo(body.todo);
      if (getTodos().some((t) => t.id === todo.id))
        throw new Error("Aufgabe existiert bereits.");
      transaction(() => {
        putTodo(todo);
        for (const m of (body.messages || []).slice(0, 200)) {
          if (
            ["user", "assistant"].includes(m.role) &&
            typeof m.content === "string" &&
            m.content.length <= 30000
          )
            addMessage(todo.id, m.role, m.content);
        }
      });
    } else if (body.action === "move") {
      const todos = getTodos();
      if (!Array.isArray(body.moves) || body.moves.length > 10000)
        throw new Error("Ungültige Reihenfolge.");
      const updates = body.moves.map(
        (m: {
          id: string;
          plannedDate: string | null;
          position: number;
          time?: string;
        }) => {
          const t = todos.find((t) => t.id === m.id);
          if (!t) throw new Error("Aufgabe nicht gefunden.");
          return validTodo({
            ...t,
            plannedDate: m.plannedDate,
            position: m.position,
            time: m.time === undefined ? t.time : m.time,
          });
        },
      );
      transaction(() => updates.forEach(putTodo));
    } else throw new Error("Unbekannte Aktion.");
    return Response.json({ todos: getTodos() });
  } catch (error) {
    return errorResponse(error);
  }
}

async function handlePOST(request: Request) {
  try {
    sameOrigin(request);
    const action = (await request.clone().json()).action;
    const before = getTodos(),
      lifeBefore = getLife();
    const response = await handlePost(request);
    if (!response.ok || action === "undo") return response;
    const data = await response.json();
    const lifeAfter = trackMeals(
      lifeBefore,
      before,
      data.todos,
      dateKey(new Date()),
    );
    if (!isDeepStrictEqual(lifeBefore, lifeAfter)) {
      saveLife(lifeAfter);
      return Response.json({
        ...data,
        lifeChange: { before: lifeBefore, after: lifeAfter },
      });
    }
    return Response.json(data);
  } catch (e) {
    return errorResponse(e);
  }
}

export const POST = accountRoute(handlePOST);
