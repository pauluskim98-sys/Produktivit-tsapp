"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Link2 } from "lucide-react";

type Subscription={available:boolean;url:string|null};

export default function CalendarSubscriptionSettings(){
  const [data,setData]=useState<Subscription|null>(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [copied,setCopied]=useState(false);
  useEffect(()=>{
    const request=new AbortController();
    void fetch("/api/calendar-subscription",{signal:request.signal,cache:"no-store"})
      .then(async response=>{
        if(!response.ok)throw Error("Das Kalenderabo konnte nicht geladen werden.");
        setData(await response.json());
      }).catch(err=>{if(!request.signal.aborted)setError(err.message);});
    return ()=>request.abort();
  },[]);
  async function change(action:"enable"|"disable"){
    setBusy(true);setError("");setCopied(false);
    try {
      const response=await fetch("/api/calendar-subscription",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action})});
      const next=await response.json();
      if(!response.ok)throw Error(next.error || "Das Kalenderabo konnte nicht geändert werden.");
      setData(next);
    } catch(err){setError((err as Error).message);}
    finally{setBusy(false);}
  }
  return <details className="settings-section"><summary>Kalender abonnieren</summary>
    {!data && !error && <p role="status">Kalenderabo wird geladen …</p>}
    {data && !data.available && <p>Für automatische Aktualisierungen braucht dein Kalenderprogramm die öffentlich erreichbare HTTPS-Adresse deiner LifeMap. In der Online-Version findest du hier deinen privaten Abolink.</p>}
    {data?.available && <>
      <p>Füge die Adresse im anderen Kalender als Kalenderabo hinzu. Der andere Kalender bestimmt, wie oft er Änderungen abruft.</p>
      {data.url ? <>
        <label>Privater Abolink<input type="url" readOnly value={data.url} onFocus={event=>event.currentTarget.select()}/></label>
        <button type="button" className="secondary-button" onClick={async()=>{
          try {await navigator.clipboard.writeText(data.url!);setCopied(true);}
          catch {setError("Markiere den Link und kopiere ihn mit Strg+C.");}
        }}>{copied?<Check size={15}/>:<Copy size={15}/>} {copied?"Kopiert":"Link kopieren"}</button>
        <p>Wer diesen Link hat, kann deine exportierten Termine lesen.</p>
        <button type="button" className="secondary-button" disabled={busy} onClick={()=>void change("disable")}>Abolink widerrufen</button>
      </> : <button type="button" className="secondary-button" disabled={busy} onClick={()=>void change("enable")}><Link2 size={15}/> Privaten Abolink erstellen</button>}
    </>}
    {error && <p role="alert">{error}</p>}
  </details>;
}
