import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { issueSession, randomToken, sessionCookie } from "../lib/private-account.ts";
import { completeDesktopSignIn, desktopSignInCookie } from "../lib/desktop-sign-in.ts";

test("two authenticated accounts cannot read each other's tasks, notes or uploads", {timeout:30000}, async () => {
  const socket = createServer();
  await new Promise((resolve, reject) => { socket.once("error",reject); socket.listen(0,"127.0.0.1",resolve); });
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  const root = await mkdtemp(join(tmpdir(),"lifemap-isolation-"));
  const key = randomToken(), origin="https://lifemap-test.invalid";
  const child = spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{env:{...process.env,DATABASE_PATH:join(root,"isolated.sqlite"),LIFEMAP_PUBLIC_ORIGIN:origin,LIFEMAP_GOOGLE_CLIENT_ID:"test.apps.googleusercontent.com",LIFEMAP_GOOGLE_CLIENT_SECRET:"fake-test-only",LIFEMAP_SESSION_SECRET:key},stdio:["ignore","ignore","inherit"]});
  try {
    const url=`http://127.0.0.1:${port}`;
    let ready=false;
    for(let i=0;i<60;i++) {
      if(child.exitCode!==null)break;
      try { ready=(await fetch(`${url}/api/state`,{signal:AbortSignal.timeout(500)})).status===401; if(ready)break; } catch {}
      await pause(150);
    }
    assert.ok(ready,"anonymous access must be denied");
    const account = async (subject) => {
      const cookie = `${sessionCookie}=${await issueSession(key,subject)}`;
      return (path, body) => fetch(`${url}${path}`,{method:body===undefined?"GET":"POST",headers:{Cookie:cookie,Host:"lifemap-test.invalid",Origin:origin,...(body===undefined || body instanceof FormData?{}:{"Content-Type":"application/json"})},body:body===undefined || body instanceof FormData?body:JSON.stringify(body)});
    };
    const alice=await account("test-alice"), bob=await account("test-bob");
    const date="2026-11-05";
    const todo={id:crypto.randomUUID(),title:"Nur Alice",description:"",notes:"",done:false,priority:"none",plannedDate:date,time:"",deadline:null,duration:null,tags:[],subtasks:[],position:1,createdAt:new Date().toISOString()};
    const save = await alice("/api/todos",{action:"save",todo});
    assert.equal(save.status,200,save.ok?undefined:await save.text());
    assert.equal((await alice("/api/notes",{date,content:"Privat"})).status,200);
    const form=new FormData(); form.append("files",new Blob(["Privat"],{type:"text/plain"}),"privat.txt");
    const upload=await alice("/api/storage",form); assert.equal(upload.status,200);
    const file=(await upload.json()).added[0];
    const [own,other] = await Promise.all([alice("/api/state").then(r=>r.json()),bob("/api/state").then(r=>r.json())]);
    assert.equal(own.todos[0].id,todo.id);
    assert.equal(own.dayNotes[date],"Privat");
    assert.deepEqual(other.todos,[]);
    assert.deepEqual(other.dayNotes,{});
    assert.equal((await bob(`/api/storage?file=${file}`)).status,404);
    assert.equal(await (await alice(`/api/storage?file=${file}`)).text(),"Privat");
    assert.equal((await bob("/api/todos",{action:"save",todo:{...todo,title:"Nur Bob"}})).status,200);
    assert.equal((await (await alice("/api/state")).json()).todos[0].title,"Nur Alice");
    assert.equal((await (await bob("/api/state")).json()).todos[0].title,"Nur Bob");
    const login=await fetch(`${url}/api/auth/google`,{redirect:"manual"});
    assert.equal(new URL(login.headers.get("location")).hostname,"accounts.google.com");
    assert.equal(new URL(login.headers.get("location")).searchParams.get("code_challenge_method"),"S256");
    assert.equal((await fetch(`${url}/api/calendar-subscription`)).status,401);
    assert.equal((await fetch(`${url}/api/calendar-feed?key=ungueltig`)).status,404);
    const subscribe=async(account)=>new URL((await (await account("/api/calendar-subscription",{action:"enable"})).json()).url);
    const aliceLink=await subscribe(alice),bobLink=await subscribe(bob);
    const feed=link=>fetch(`${url}${link.pathname}${link.search}`);
    const first=await feed(aliceLink);
    assert.match(first.headers.get("content-type"),/^text\/calendar/);
    const aliceCalendar=await first.text();
    assert.match(aliceCalendar,/SUMMARY:Nur Alice/);
    assert.doesNotMatch(aliceCalendar,/Nur Bob|Privat/);
    assert.match(await (await feed(bobLink)).text(),/SUMMARY:Nur Bob/);
    assert.equal((await alice("/api/todos",{action:"save",todo:{...todo,title:"Alice aktualisiert"}})).status,200);
    assert.match(await (await feed(aliceLink)).text(),/SUMMARY:Alice aktualisiert/);
    await alice("/api/calendar-subscription",{action:"disable"});
    assert.equal((await feed(aliceLink)).status,404);
    assert.equal((await feed(bobLink)).status,200);
    const desktop=body=>fetch(`${url}/api/auth/desktop`,{method:"POST",
      headers:{Origin:origin,"Content-Type":"application/json",...(body.cookie?{Cookie:body.cookie}:{})},
      body:JSON.stringify({action:body.action})});
    const start=await desktop({action:"start"});
    assert.equal(start.status,200);
    const verifier=start.headers.getSetCookie().find(value=>value.startsWith(desktopSignInCookie)).split(";")[0];
    const ticket=new URL((await start.json()).url,origin).searchParams.get("desktop");
    const authorize=await fetch(`${url}/api/auth/google?desktop=${ticket}`,{redirect:"manual"});
    assert.equal(new URL(authorize.headers.get("location")).hostname,"accounts.google.com");
    assert.equal((await (await desktop({action:"check",cookie:verifier})).json()).status,"pending");
    process.env.DATABASE_PATH=join(root,"isolated.sqlite");
    assert.equal(completeDesktopSignIn(ticket,"test-alice"),true);
    assert.equal((await (await desktop({action:"check",cookie:`${desktopSignInCookie}=${ticket}`})).json()).status,"expired");
    const check=await desktop({action:"check",cookie:verifier});
    assert.equal((await check.json()).status,"ready");
    const session=check.headers.getSetCookie().find(value=>value.startsWith(sessionCookie)).split(";")[0];
    assert.equal((await (await fetch(`${url}/api/state`,{headers:{Cookie:session}})).json()).todos[0].title,"Alice aktualisiert");
    assert.equal((await (await desktop({action:"check",cookie:verifier})).json()).status,"expired");

    const eventDate=new Date(Date.now()+4*86400000).toISOString().slice(0,10).replaceAll("-","");
    const content=["BEGIN:VCALENDAR","VERSION:2.0","BEGIN:VEVENT","UID:edit-test",
      `DTSTART:${eventDate}T090000Z`,`DTEND:${eventDate}T100000Z`,"SUMMARY:Import prüfen","END:VEVENT","END:VCALENDAR"].join("\r\n");
    assert.equal((await alice("/api/calendar",{action:"connect",name:"Externe Termine",content})).status,200);
    const original=(await (await alice("/api/state")).json()).events[0];
    const shorter=new Date(Date.parse(original.end)-1800000).toISOString();
    const edit=await alice("/api/calendar-edit",{action:"event",id:original.connectionId,eventId:original.id,
      details:{start:original.start,end:shorter,allDay:false,location:"Testort"}});
    assert.equal(edit.status,200);
    const {historyChange}=await edit.json();
    assert.equal((await alice("/api/calendar",{action:"sync",id:original.connectionId})).status,200);
    const updated=(await (await alice("/api/state")).json()).events[0];
    assert.equal(updated.end,shorter);
    assert.equal(updated.location,"Testort");
    assert.equal((await alice("/api/calendar-edit",{action:"history-change",change:historyChange,redo:false})).status,200);
    assert.equal((await (await alice("/api/state")).json()).events[0].end,original.end);

    const recurring=(uid,rule,date=eventDate,start="110000",end="120000")=>["BEGIN:VEVENT",`UID:${uid}`,`DTSTART:${date}T${start}Z`,
      `DTEND:${date}T${end}Z`,...(rule?["RRULE:FREQ=DAILY;COUNT=3"]:[]),"SUMMARY:Training","END:VEVENT"];
    const nextWeek=new Date(Date.now()+11*86400000).toISOString().slice(0,10).replaceAll("-","");
    const nextDay=new Date(Date.now()+5*86400000).toISOString().slice(0,10).replaceAll("-","");
    const seriesContent=["BEGIN:VCALENDAR","VERSION:2.0",...recurring("training-series",true),
      ...recurring("training-once",false),...recurring("training-another",false,nextWeek),
      ...recurring("training-other-weekday",false,nextDay),
      ...recurring("training-other-hour",false,nextWeek,"160000","170000"),"END:VCALENDAR"].join("\r\n");
    const imported=await alice("/api/calendar",{action:"connect",name:"Serie und Einzeltermin",content:seriesContent});
    assert.equal(imported.status,200);
    const allEvents=async()=>(await (await alice("/api/state")).json()).events;
    const candidates=(await allEvents()).filter(event=>event.title==="Training");
    const [firstOccurrence,secondOccurrence,thirdOccurrence]=candidates.filter(event=>event.seriesId).sort((a,b)=>a.start.localeCompare(b.start));
    const [once,otherWeekday,later,otherHour]=candidates.filter(event=>!event.seriesId).sort((a,b)=>a.start.localeCompare(b.start));
    assert.ok(firstOccurrence && secondOccurrence && thirdOccurrence && once && later && otherWeekday && otherHour);
    const changeEvent=(event,action,patch)=>alice("/api/calendar-edit",{action,id:event.connectionId,eventId:event.id,...patch});
    assert.equal((await changeEvent(once,"edit-series",{title:"Ungültig"})).status,400);
    assert.equal((await changeEvent(firstOccurrence,"event",{title:"Training einzeln",color:"#998877",details:{location:"Halle"}})).status,200);
    const afterSingle=await allEvents();
    assert.equal(afterSingle.find(event=>event.id===firstOccurrence.id).title,"Training einzeln");
    assert.equal(afterSingle.find(event=>event.id===secondOccurrence.id).title,"Training");
    const renamed=await changeEvent(secondOccurrence,"edit-series",{title:"Lauftraining"});
    assert.equal(renamed.status,200);
    const {historyChange:seriesChange}=await renamed.json();
    assert.equal((await alice("/api/calendar",{action:"sync",id:firstOccurrence.connectionId})).status,200);
    const afterSeries=await allEvents();
    assert.ok([firstOccurrence,secondOccurrence,thirdOccurrence].every(({id})=>afterSeries.find(event=>event.id===id).title==="Lauftraining"));
    assert.equal(afterSeries.find(event=>event.id===once.id).title,"Training");
    assert.equal(afterSeries.find(event=>event.id===firstOccurrence.id).location,"Halle");
    assert.equal(afterSeries.find(event=>event.id===firstOccurrence.id).color,"#998877");
    assert.equal(afterSeries.find(event=>event.id===thirdOccurrence.id).location,"");
    assert.equal((await alice("/api/calendar-edit",{action:"history-change",change:seriesChange,redo:false})).status,200);
    const undone=await allEvents();
    assert.equal(undone.find(event=>event.id===firstOccurrence.id).title,"Training einzeln");
    assert.equal(undone.find(event=>event.id===secondOccurrence.id).title,"Training");
    const shiftedStart=new Date(Date.parse(once.start)+3600000).toISOString();
    const shiftedEnd=new Date(Date.parse(shiftedStart)+1800000).toISOString();
    const matching=await changeEvent(once,"edit-series",{scope:"weekday",timeZone:"Europe/Berlin",title:"Nachmittagstraining",
      details:{start:shiftedStart,end:shiftedEnd,allDay:false,location:"Park"}});
    assert.equal(matching.status,200,matching.ok?undefined:await matching.text());
    const {historyChange:matchingChange}=await matching.json();
    assert.equal((await alice("/api/calendar",{action:"sync",id:once.connectionId})).status,200);
    const flattened=await allEvents();
    for (const original of [once,later]) {
      const current=flattened.find(event=>event.id===original.id);
      assert.equal(current.title,"Nachmittagstraining");
      assert.equal(current.location,"Park");
      assert.equal(Date.parse(current.start)-Date.parse(original.start),3600000);
      assert.equal(Date.parse(current.end)-Date.parse(current.start),1800000);
    }
    assert.equal(flattened.find(event=>event.id===secondOccurrence.id).title,"Training");
    assert.equal(flattened.find(event=>event.id===secondOccurrence.id).start,secondOccurrence.start);
    assert.equal(flattened.find(event=>event.id===otherWeekday.id).title,"Training");
    assert.equal(flattened.find(event=>event.id===otherWeekday.id).start,otherWeekday.start);
    assert.equal(flattened.find(event=>event.id===otherHour.id).title,"Training");
    assert.equal(flattened.find(event=>event.id===otherHour.id).start,otherHour.start);
    assert.equal((await alice("/api/calendar-edit",{action:"history-change",change:matchingChange,redo:false})).status,200);
    assert.equal((await allEvents()).find(event=>event.id===later.id).start,later.start);
    assert.equal((await alice("/api/calendar-edit",{action:"history-change",change:matchingChange,redo:true})).status,200);
    assert.equal((await allEvents()).find(event=>event.id===later.id).title,"Nachmittagstraining");
  } finally { child.kill(); }
});
