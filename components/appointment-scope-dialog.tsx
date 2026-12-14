"use client";

import { useId, useState } from "react";
import type { CalendarPointer } from "@/lib/calendar-interactions";
import { useAnchoredCalendarPanel } from "./use-anchored-calendar-panel";
import { useDialog } from "./use-dialog";

export default function AppointmentScopeDialog({
  title, anchor, deleting, oneLabel = "Nur diesen Termin", allLabel, onChoose, onClose,
}: {
  title: string;
  anchor?: CalendarPointer | null;
  deleting?: boolean;
  oneLabel?: string;
  allLabel?: string;
  onChoose: (all: boolean) => void | Promise<void>;
  onClose: () => void;
}) {
  const id = useId();
  const panel = useAnchoredCalendarPanel(anchor);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useDialog(true, id, panel);

  const heading = deleting ? "Welche Termine löschen?" : "Änderungen übernehmen";
  const close = () => { if (!busy) onClose(); };
  return (
    <div className="detail-backdrop appointment-scope-backdrop"
      onPointerDown={event => { if (event.target === event.currentTarget) close(); }}>
      <section ref={panel} className="appointment-scope-dialog" role="dialog" aria-modal="true"
        aria-labelledby={id} onKeyDown={event => {
          if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
        }}>
        <h3 id={id}>{heading}</h3>
        <p>{title || "Termin ohne Titel"}</p>
        <form className="calendar-event-choices" onSubmit={async event => {
          event.preventDefault();
          if (busy) return;
          setBusy(true);
          setError("");
          try { await onChoose(all); }
          catch (cause) { setError(cause instanceof Error ? cause.message : "Die Änderung konnte nicht gespeichert werden."); }
          finally { setBusy(false); }
        }}>
          {allLabel && (
            <fieldset disabled={busy}>
              <legend className="sr-only">Geltungsbereich</legend>
              {[oneLabel, allLabel].map((label, index) => (
                <label key={index}>
                  <input type="radio" name={id} checked={all === (index === 1)}
                    data-initial-focus={index === 0 || undefined}
                    onChange={() => setAll(index === 1)}
                    onKeyDown={event => {
                      if (event.key === "Enter" && !event.repeat) {
                        event.preventDefault(); event.currentTarget.form?.requestSubmit();
                      }
                    }} />
                  <span>{label}</span>
                </label>
              ))}
            </fieldset>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="appointment-scope-actions">
            <button type="button" className="secondary-button" data-close disabled={busy} onClick={close}>Abbrechen</button>
            <button type="submit" className="primary-button" disabled={busy}
              data-initial-focus={!allLabel || undefined}>{deleting ? "Löschen" : "Übernehmen"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
