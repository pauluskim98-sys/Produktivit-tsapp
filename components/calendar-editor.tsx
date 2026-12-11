"use client";
import ColorSwatches from "@/components/color-swatches";
import { useEffect, useState } from "react";
import type { CalendarConnection, CalendarEvent } from "@/lib/types";
import { resolveImportedSeries, type CalendarRule } from "@/lib/calendar/overrides";
import { useAnchoredCalendarPanel } from "./use-anchored-calendar-panel";
import type { CalendarPointer } from "@/lib/calendar-interactions";
import { useDialog } from "./use-dialog";
import { typeTitle } from "./type-title";
import CalendarGroups, { type EventType } from "./calendar-groups";
import { addDays, dateKey, parseDate } from "@/lib/dates";
import { readEventDetails, type EventSchedule } from "@/lib/calendar/event-edit";

async function request(body:unknown) {
  const r=await fetch("/api/calendar-edit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const result=await r.json();if(!r.ok)throw new Error(result.error || "Kalenderänderung fehlgeschlagen.");
}
export function CalendarOptions({connection,onRefresh,onClose}:{connection:Pick<CalendarConnection,"id"|"name"|"color">;onRefresh:()=>Promise<void>;onClose?:()=>void}) {
  const [rules,setRules]=useState<CalendarRule[]>([]), [open,setOpen]=useState(!!onClose), [name,setName]=useState(connection.name), [color,setColor]=useState(connection.color), [busy,setBusy]=useState(false), [error,setError]=useState("");
  const [types,setTypes]=useState<EventType[]>([]);
  async function read(){const r=await fetch(`/api/calendar-edit?id=${encodeURIComponent(connection.id)}`);if(!r.ok)throw new Error("Kalenderregeln konnten nicht geladen werden.");const data=await r.json();setRules(data.rules);setTypes(data.types);}
  useEffect(()=>{
    if(!open)return;
    const refresh=()=>void read().catch((e)=>setError(e.message));
    refresh();window.addEventListener("raum-data-changed",refresh);
    return ()=>window.removeEventListener("raum-data-changed",refresh);
  },[open,connection.id]);
  async function apply(body:object, closeAfter=false){setBusy(true);setError("");try{await request({id:connection.id,...body});await onRefresh();if(closeAfter && onClose)onClose();else await read();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  const fields=<>
      <form onSubmit={(e)=>{e.preventDefault();if(!busy)void apply({action:color===connection.color?"rename-connection":"connection",name,color},true);}}><label>Name <input data-title-field value={name} required maxLength={80} onChange={(e)=>setName(e.target.value)}/></label><label>Farbe <ColorSwatches name="calendar-editor-0" value={color} onChange={(e)=>setColor(e.target.value)} /></label><button disabled={busy}>Speichern</button></form>
      <CalendarGroups types={types} rules={rules} busy={busy}
        onGroup={(group,titles)=>void apply({action:"group-members",...group,titles})}
        onRule={(group,match)=>void apply({action:"group",...group,match})}
        onRemove={(rule)=>void apply({action:"remove",kind:rule.kind,key:rule.key})}
        onRestore={(rule)=>void apply({action:"restore",kind:rule.kind,key:rule.key})}/>
      {error && <small role="alert">{error}</small>}
    </>;
  if(onClose)return <div className="modal-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget && !busy)onClose();}}>
    <section className="modal calendar-options" role="dialog" aria-modal="true" aria-label="Kalendereinstellungen" tabIndex={-1} data-initial-focus data-type-title="settings"
      onKeyDown={(event)=>{
        if(typeTitle(event,setName))return;
        if(event.target===event.currentTarget && event.key==="Enter" && !event.repeat){event.preventDefault();event.currentTarget.querySelector("form")?.requestSubmit();}
      }}>
      <div className="modal-heading"><h2>Kalendereinstellungen</h2><button type="button" data-close aria-label="Schließen" onClick={onClose}>×</button></div>
      {fields}
    </section>
  </div>;
  return <details className="calendar-options" onToggle={(event)=>setOpen(event.currentTarget.open)}><summary>Kalender bearbeiten</summary>{open && fields}</details>;
}

export function CalendarEventEditor({event,connection,onClose,onRefresh,deleteOnly=false,matchesWeekday=false,timeZone,pendingSchedule,getAnchor}:{event:CalendarEvent;connection?:CalendarConnection;onClose:()=>void;onRefresh:()=>Promise<void>;deleteOnly?:boolean;matchesWeekday?:boolean;timeZone:string;pendingSchedule?:EventSchedule;getAnchor?:()=>CalendarPointer|null}) {
  const originalColor=event.color||connection?.color||"#557caa";
  const [title,setTitle]=useState(event.title), [color,setColor]=useState(originalColor), [deleting,setDeleting]=useState(deleteOnly), [busy,setBusy]=useState(false), [error,setError]=useState("");
  const [confirming,setConfirming]=useState(!deleteOnly && !!pendingSchedule), [scope,setScope]=useState<"event"|"series"|"weekday">("event");
  const [deleteScope,setDeleteScope]=useState<"event"|"series"|"weekday">("event");
  const [choiceAnchor,setChoiceAnchor]=useState(()=>deleteOnly || pendingSchedule ? getAnchor?.() : null);
  const panel=useAnchoredCalendarPanel(confirming || deleting ? choiceAnchor : null);
  const [verifiedScope,setVerifiedScope]=useState<"series"|"weekday"|null>();
  const [scopeAttempt,setScopeAttempt]=useState(0);
  const relatedScope=event.seriesId?"series":matchesWeekday?"weekday":verifiedScope;
  useEffect(()=>{
    if(event.seriesId || matchesWeekday)return;
    let active=true;
    void resolveImportedSeries(event,[],timeZone).then(scope=>{
      if(!active)return;
      setVerifiedScope(scope);
      if(!scope)setConfirming(false);
    })
      .catch(error=>{if(active)setError(error.message);});
    return ()=>{active=false;};
  },[event,matchesWeekday,timeZone,scopeAttempt]);
  const relatedLabel=relatedScope==="series"?"Alle Termine dieser Serie":"Gleichnamige Termine am selben Wochentag zur selben Uhrzeit";
  const dateTime=(stamp:string)=>{
    const date=new Date(stamp);
    return `${dateKey(date)}T${String(date.getHours()).padStart(2,"0")}:${String(date.getMinutes()).padStart(2,"0")}`;
  };
  const editableStart=(value:EventSchedule)=>value.allDay?value.start:dateTime(value.start);
  const editableEnd=(value:EventSchedule)=>value.allDay?dateKey(addDays(parseDate(value.end),-1)):dateTime(value.end);
  const initial=pendingSchedule ?? event;
  const [start,setStart]=useState(editableStart(initial)),[end,setEnd]=useState(editableEnd(initial)),[allDay,setAllDay]=useState(initial.allDay);
  const [description,setDescription]=useState(event.description),[location,setLocation]=useState(event.location);
  const changedTime=editableStart(event)!==start || editableEnd(event)!==end || event.allDay!==allDay;
  const changedDetails=changedTime || description!==event.description || location!==event.location;
  const changedTitle=title.trim()!==event.title;
  const changedColor=color!==originalColor;
  useDialog(true,`imported:${event.id}`);
  async function apply(hidden:boolean,target:"event"|"series"|"weekday"="event"){
    if(busy || relatedScope===undefined)return;
    setBusy(true);setError("");
    try {
      const details=hidden || !changedDetails ? undefined : readEventDetails({
        ...(description!==event.description?{description}:{}),...(location!==event.location?{location}:{}),
        ...(changedTime?{allDay,start:allDay?start:new Date(start).toISOString(),
          end:allDay?dateKey(addDays(parseDate(end),1)):new Date(end).toISOString()}:{}),
      });
      await request({action:!hidden && target!=="event"?"edit-series":"event",id:event.connectionId,eventId:event.id,
        title:!hidden && changedTitle?title:undefined,color:!hidden && changedColor?color:undefined,scope:target,timeZone,hidden,details});
      await onRefresh();onClose();
    }catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  function submitEdit(){
    if(busy || relatedScope===undefined)return;
    if(!title.trim()){setError("Bitte einen Titel eingeben.");return;}
    setError("");
    if(!changedDetails && !changedTitle && !changedColor){onClose();return;}
    if(relatedScope){setChoiceAnchor(getAnchor?.());setScope("event");setConfirming(true);return;}
    void apply(false);
  }
  const dismiss=()=>{if(!busy){if(confirming)setConfirming(false);else onClose();}};
  return <div className="modal-backdrop" onMouseDown={(e)=>{if(e.target===e.currentTarget && !busy)onClose();}}><section ref={panel} className="modal calendar-event-editor" role="dialog" aria-modal="true" aria-label="Importierten Termin bearbeiten" tabIndex={-1} data-initial-focus={deleting || confirming?undefined:true} data-type-title="event" onKeyDown={(e)=>{
    if(!deleting && !confirming && typeTitle(e,setTitle))return;
    if(e.target===e.currentTarget && e.key==="Enter" && !e.repeat){e.preventDefault();e.currentTarget.querySelector("form")?.requestSubmit();}
    if(e.key==="Escape"){e.stopPropagation();dismiss();}
  }}>
    <div className="modal-heading"><h2>{deleting?"Termin entfernen":confirming?"Terminserie bearbeiten":"Termin bearbeiten"}</h2><button type="button" data-close aria-label={confirming?"Zurück zur Bearbeitung":"Schließen"} onClick={dismiss}>×</button></div>
    {deleting && <p><strong>{event.title}</strong></p>}
    <p>{connection?.name} · {event.allDay ? event.start.slice(0,10) : new Date(event.start).toLocaleString("de-DE",{dateStyle:"medium",timeStyle:"short"})}</p>
    {relatedScope===undefined && (error?<button type="button" onClick={()=>{setError("");setScopeAttempt(value=>value+1);}}>Serie erneut prüfen</button>:<p role="status">Terminserie wird geprüft …</p>)}
    {!deleting && !confirming && <form onSubmit={(e)=>{e.preventDefault();submitEdit();}}>
      <label>Titel <input data-title-field required maxLength={300} value={title} onChange={(e)=>setTitle(e.target.value)}/></label>
      <label><input type="checkbox" checked={allDay} onChange={event=>{
        const next=event.target.checked;
        setAllDay(next);setStart(next?start.slice(0,10):`${start}T09:00`);setEnd(next?end.slice(0,10):`${end}T10:00`);
      }}/> Ganztägig</label>
      <label>Beginn <input type={allDay?"date":"datetime-local"} value={start} required onChange={event=>setStart(event.target.value)}/></label>
      <label>{allDay?"Letzter Tag":"Ende"} <input type={allDay?"date":"datetime-local"} value={end} required onChange={event=>setEnd(event.target.value)}/></label>
      <label>Ort <input value={location} maxLength={500} onChange={event=>setLocation(event.target.value)}/></label>
      <label>Beschreibung <textarea value={description} maxLength={10000} onChange={event=>setDescription(event.target.value)}/></label>
      <label>Farbe <ColorSwatches name="calendar-editor-1" value={color} onChange={(e)=>setColor(e.target.value)} /></label>
      <button disabled={busy || relatedScope===undefined}>Speichern</button><button type="button" disabled={busy || relatedScope===undefined} onClick={()=>{setChoiceAnchor(getAnchor?.());setDeleteScope("event");setDeleting(true);}}>Aus Lifemap entfernen</button>
    </form>}
    {confirming && relatedScope && <form className="calendar-event-choices" onSubmit={event=>{event.preventDefault();void apply(false,scope);}}>
      <fieldset disabled={busy}>
        <legend>{changedDetails?"Änderungen übernehmen für":changedTitle && changedColor?"Titel und Farbe übernehmen für":changedTitle?"Neuen Titel übernehmen für":"Farbe übernehmen für"}</legend>
        {(["event",relatedScope] as const).map(option=><label key={option}>
          <input type="radio" name="calendar-edit-scope" value={option} checked={scope===option} autoFocus={option==="event"}
            onChange={()=>setScope(option)} onKeyDown={event=>{
              if(event.key==="Enter" && !event.repeat){event.preventDefault();event.currentTarget.form?.requestSubmit();}
            }}/>
          <span>{option==="event"?"Nur diesen Termin":relatedLabel}</span>
        </label>)}
      </fieldset>
      {relatedScope==="weekday" && <p>LifeMap vergleicht den ursprünglichen Titel, Wochentag und die Startzeit in diesem Kalender.</p>}
      <button type="submit" disabled={busy}>Speichern</button>
      <button type="button" disabled={busy} onClick={()=>setConfirming(false)}>Zurück</button>
    </form>}
    {deleting && <form className="calendar-event-choices calendar-delete-choices" onSubmit={(event)=>{event.preventDefault();if(!busy)void apply(true,deleteScope);}}>
      {relatedScope && <fieldset disabled={busy}>
        <legend>Aus Lifemap entfernen</legend>
        {(["event",relatedScope] as const).map((option)=><label key={option}>
          <input type="radio" name="calendar-deletion-scope" value={option} checked={deleteScope===option}
            autoFocus={option==="event"} onChange={()=>setDeleteScope(option)}
            onKeyDown={(event)=>{if(event.key==="Enter" && !event.repeat){event.preventDefault();event.currentTarget.form?.requestSubmit();}}}/>
          <span>{option==="event"?"Nur diesen Termin":relatedLabel}</span>
        </label>)}
      </fieldset>}
      <button type="submit" disabled={busy || relatedScope===undefined} autoFocus={relatedScope===null}>Entfernen</button>
      <button type="button" disabled={busy} onClick={()=>deleteOnly?onClose():setDeleting(false)}>Abbrechen</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </section></div>;
}
