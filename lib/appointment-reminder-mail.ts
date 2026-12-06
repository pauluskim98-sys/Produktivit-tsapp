import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { dueAppointments, reminderProfile } from "./appointment-reminder-store";

const presenceWindow=75000;
const deliveryWindow=23*3600000;

export function startAppointmentEmailScheduler(){
  const key=process.env.LIFEMAP_RESEND_KEY?.trim(),from=process.env.LIFEMAP_REMINDER_FROM?.trim();
  if(!key || !from)return;
  const runtime=globalThis as typeof globalThis & {lifemapAppointmentMailStarted?:boolean};
  if(runtime.lifemapAppointmentMailStarted)return;
  runtime.lifemapAppointmentMailStarted=true;
  const root=join(dirname(process.env.DATABASE_PATH || join(process.cwd(),"data","raum.sqlite")),"accounts");
  let running=false;
  async function tick(){
    if(running)return;
    running=true;
    try {
      for(const folder of readdirSync(root,{withFileTypes:true})){
        if(!folder.isDirectory() || !/^[a-f0-9]{64}$/.test(folder.name))continue;
        const path=join(root,folder.name,"raum.sqlite");
        let database:DatabaseSync|undefined;
        try {
          database=new DatabaseSync(path,{readOnly:false});
          database.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON");
          if(!database.prepare("SELECT 1 FROM sqlite_master WHERE name='AppointmentReminderProfile'").get())continue;
          const profile=reminderProfile(database),now=Date.now();
          if(!profile.email || !profile.emailEnabled || now-profile.seenAt<presenceWindow)continue;
          const state=database.prepare("SELECT shown,dismissed,mailed FROM AppointmentReminderState WHERE todoId=? AND due=?");
          for(const appointment of dueAppointments(database,profile.zone,now)){
            if(now-appointment.due>deliveryWindow || now-Math.max(appointment.due,reminderProfile(database).seenAt)<presenceWindow)continue;
            const delivery=state.get(appointment.id,appointment.due);
            if(delivery?.shown || delivery?.dismissed || delivery?.mailed)continue;
            const idempotencyKey=createHash("sha256").update(`${folder.name}:${appointment.id}:${appointment.due}`).digest("hex");
            const response=await fetch("https://api.resend.com/emails",{
              method:"POST",signal:AbortSignal.timeout(10000),
              headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json","Idempotency-Key":`lifemap/${idempotencyKey}`},
              body:JSON.stringify({from,to:[profile.email],subject:"LifeMap · Terminerinnerung",
                text:`${appointment.title}\n${appointment.day.split("-").reverse().join(".")} · ${appointment.time}`}),
            });
            if(response.ok)database.prepare(`INSERT INTO AppointmentReminderState(todoId,due,mailed) VALUES(?,?,1)
              ON CONFLICT(todoId,due) DO UPDATE SET mailed=1`).run(appointment.id,appointment.due);
            else console.warn("LifeMap: Erinnerungs-E-Mail konnte nicht gesendet werden.",response.status);
          }
        }catch(error){
          if((error as NodeJS.ErrnoException).code!=="ENOENT")console.warn("LifeMap: Erinnerungsversand konnte nicht abgeschlossen werden.");
        }finally{database?.close();}
      }
    }catch(error){
      if((error as NodeJS.ErrnoException).code!=="ENOENT")console.warn("LifeMap: Erinnerungsversand konnte nicht gestartet werden.");
    }finally{running=false;}
  }
  const timer=setInterval(()=>void tick(),60000);
  timer.unref();
}
