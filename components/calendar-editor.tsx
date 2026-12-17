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
import AppointmentScopeDialog from "./appointment-scope-dialog";
import { importedEventDisplayTitle } from "@/lib/subjects";

async function request(body:unknown) {
  const r=await fetch("/api/calendar-edit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const result=await r.json();if(!r.ok)throw new Error(result.error || "Kalenderänderung fehlgeschlagen.");
}
export function CalendarOptions({connection,onRefresh,onClose,anchor}:{connection:Pick<CalendarConnection,"id"|"name"|"color">;onRefresh:()=>Promise<void>;onClose?:()=>void;anchor?:CalendarPointer|null}) {
  const [rules,setRules]=useState<CalendarRule[]>([]), [open,setOpen]=useState(!!onClose), [name,setName]=useState(connection.name), [color,setColor]=useState(connection.color), [busy,setBusy]=useState(false), [error,setError]=useState("");
  const [types,setTypes]=useState<EventType[]>([]);
  const panel=useAnchoredCalendarPanel(anchor);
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
    <section ref={panel} className="modal calendar-options" role="dialog" aria-modal="true" aria-label="Kalendereinstellungen" tabIndex={-1} data-initial-focus data-type-title="settings"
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
  const displayTitle=importedEventDisplayTitle(event.title);
  const [title,setTitle]=useState(displayTitle), [color,setColor]=useState(originalColor), [deleting,setDeleting]=useState(deleteOnly), [busy,setBusy]=useState(false), [error,setError]=useState("");
  const [confirming,setConfirming]=useState(!deleteOnly && !!pendingSchedule);
  const [editorAnchor]=useState(()=>getAnchor?.());
  const [choiceAnchor,setChoiceAnchor]=useState(editorAnchor);
  const choosing=deleting || confirming;
  const panel=useAnchoredCalendarPanel(choosing ? null : editorAnchor);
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
  const changedTitle=title.trim()!==displayTitle;
  const changedColor=color!==originalColor;
  useDialog(!choosing,`imported:${event.id}`,panel);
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
    }finally{setBusy(false);}
  }
  function submitEdit(){
    if(busy || relatedScope===undefined)return;
    if(!title.trim()){setError("Bitte einen Titel eingeben.");return;}
    setError("");
    if(!changedDetails && !changedTitle && !changedColor){onClose();return;}
    if(relatedScope){setChoiceAnchor(getAnchor?.());setConfirming(true);return;}
    void apply(false).catch(cause=>setError((cause as Error).message));
  }
  if(choosing && relatedScope!==undefined)return <AppointmentScopeDialog title={displayTitle} anchor={choiceAnchor}
    deleting={deleting} allLabel={relatedScope ? relatedLabel : undefined}
    onChoose={all=>apply(deleting,all && relatedScope ? relatedScope : "event")}
    onClose={()=>{
      if(deleteOnly || pendingSchedule)onClose();
      else {setConfirming(false);setDeleting(false);}
    }}/>;
  return <div className="modal-backdrop" onMouseDown={(e)=>{if(e.target===e.currentTarget && !busy)onClose();}}><section ref={panel} className="modal calendar-event-editor" role="dialog" aria-modal="true" aria-label="Termin bearbeiten" tabIndex={-1} data-initial-focus data-type-title="event" onKeyDown={(e)=>{
    if(!choosing && typeTitle(e,setTitle))return;
    if(e.target===e.currentTarget && e.key==="Enter" && !e.repeat){e.preventDefault();e.currentTarget.querySelector("form")?.requestSubmit();}
    if(e.key==="Escape" && !busy){e.stopPropagation();onClose();}
  }}>
    <div className="modal-heading"><h2>Termin bearbeiten</h2><button type="button" data-close aria-label="Schließen" onClick={onClose}>×</button></div>
    <p>{connection?.name} · {event.allDay ? event.start.slice(0,10) : new Date(event.start).toLocaleString("de-DE",{dateStyle:"medium",timeStyle:"short"})}</p>
    {relatedScope===undefined && (error?<button type="button" onClick={()=>{setError("");setScopeAttempt(value=>value+1);}}>Serie erneut prüfen</button>:<p role="status">Terminserie wird geprüft …</p>)}
    {!choosing && <form onSubmit={(e)=>{e.preventDefault();submitEdit();}}>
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
      <button disabled={busy || relatedScope===undefined}>Speichern</button><button type="button" disabled={busy || relatedScope===undefined} onClick={()=>{setChoiceAnchor(getAnchor?.());setDeleting(true);}}>Löschen</button>
    </form>}
    {error && <p role="alert">{error}</p>}
  </section></div>;
}
