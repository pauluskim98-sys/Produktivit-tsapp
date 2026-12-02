"use client";

import { useEffect, useState } from "react";

async function desktopRequest(action:"start"|"check",signal:AbortSignal){
  const response=await fetch("/api/auth/desktop",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action}),signal});
  const data=await response.json();
  if(!response.ok)throw Error(data.error || "Die Anmeldung ist fehlgeschlagen.");
  return data;
}

export default function DesktopGoogleLogin(){
  const [attempt,setAttempt]=useState(0);
  const [url,setUrl]=useState("");
  const [waiting,setWaiting]=useState(false);
  const [error,setError]=useState("");
  useEffect(()=>{
    const request=new AbortController();
    void desktopRequest("start",request.signal).then(result=>setUrl(result.url))
      .catch(error=>{if(!request.signal.aborted)setError(error.message);});
    return ()=>request.abort();
  },[attempt]);
  useEffect(()=>{
    if(!waiting)return;
    const request=new AbortController();
    let timer:number|undefined;
    async function check(){
      try{
        const {status}=await desktopRequest("check",request.signal);
        if(status==="ready"){window.location.replace("/lifemap");return;}
        if(status==="expired"){setError("Der Anmeldelink ist abgelaufen.");setWaiting(false);return;}
        timer=window.setTimeout(check,1500);
      }catch(error){if(!request.signal.aborted){setError((error as Error).message);setWaiting(false);}}
    }
    timer=window.setTimeout(check,1000);
    return ()=>{request.abort();window.clearTimeout(timer);};
  },[waiting]);
  if(error)return <><p role="alert">{error}</p><button className="secondary-button" type="button" onClick={()=>{setError("");setUrl("");setAttempt(current=>current+1);}}>Erneut versuchen</button></>;
  if(!url)return <p role="status">Die Anmeldung wird vorbereitet …</p>;
  return <>
    <a className="primary-button" href={url} target="_blank" rel="noopener noreferrer" onClick={()=>setWaiting(true)}>Mit Google im Browser anmelden</a>
    {waiting && <p role="status">Nach der Anmeldung öffnet sich dein Konto hier in LifeMap.</p>}
  </>;
}
