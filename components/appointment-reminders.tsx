"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Check } from "lucide-react";
import { reminderOptions, type DueAppointment } from "@/lib/appointment-reminders";
import { parseDate } from "@/lib/dates";

const empty={notices:[] as DueAppointment[],defaultMinutes:0,emailEnabled:true,emailAvailable:false};
type ReminderChange = { defaultMinutes?:number; emailEnabled?:boolean; dismiss?:Pick<DueAppointment,"id"|"due"> };

export function useAppointmentReminders(){
  const [profile,setProfile]=useState(empty);
  const [error,setError]=useState("");
  const update=useCallback(async (change:ReminderChange={})=>{
    if(document.visibilityState==="hidden" && Object.keys(change).length===0)return;
    try {
      const response=await fetch("/api/appointment-reminders",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({zone:Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          visible:document.visibilityState==="visible",...change}),
      });
      if(!response.ok)throw Error();
      setProfile(await response.json());
      setError("");
    }catch{setError("Erinnerungen konnten nicht aktualisiert werden.");}
  },[]);
  useEffect(()=>{
    const refresh=()=>void update();
    refresh();
    const timer=window.setInterval(refresh,20000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[update]);
  return {...profile,update,error};
}

type Reminders=ReturnType<typeof useAppointmentReminders>;

export function AppointmentNotices({reminders,onOpen}:{reminders:Reminders;onOpen:(item:DueAppointment)=>void}){
  if(!reminders.notices.length)return null;
  return <section className="appointment-notices" aria-label="Fällige Terminerinnerungen">
    <header><Bell size={15}/> Erinnerungen</header>
    {reminders.notices.map(item=><div key={`${item.id}:${item.due}`}>
      <button type="button" onClick={()=>onOpen(item)}>
        <strong>{item.title}</strong>
        <small>{parseDate(item.day).toLocaleDateString("de-DE")} · {item.time}{item.overdue?" · Termin vorbei":""}</small>
      </button>
      <button type="button" className="icon-button" title="Erinnerung abhaken" aria-label={`Erinnerung abhaken: ${item.title}`}
        onClick={()=>void reminders.update({dismiss:item})}><Check size={16}/></button>
    </div>)}
  </section>;
}

export function AppointmentReminderSettings({reminders,privateAccount}:{reminders:Reminders;privateAccount:boolean}){
  return <details className="settings-section">
    <summary>Terminerinnerungen</summary>
    <label>Standard für neue Termine <select value={reminders.defaultMinutes}
      onChange={event=>void reminders.update({defaultMinutes:Number(event.target.value)})}>
      {reminderOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}
    </select></label>
    {privateAccount && <label>
      <input type="checkbox" checked={reminders.emailEnabled} disabled={!reminders.emailAvailable}
        onChange={event=>void reminders.update({emailEnabled:event.target.checked})}/>
      Per E-Mail erinnern, wenn LifeMap geschlossen ist
    </label>}
    {privateAccount && !reminders.emailAvailable && <small>E-Mail-Versand wartet auf Einrichtung auf dem LifeMap-Server.</small>}
    {reminders.error && <small role="alert">{reminders.error}</small>}
  </details>;
}
