import { accountRoute } from "@/lib/account-route";
import { db, transaction } from "@/lib/db";
import { dueAppointments, reminderProfile } from "@/lib/appointment-reminder-store";
import { readReminderTimeZone, validReminderMinutes } from "@/lib/appointment-reminders";
import { errorResponse, sameOrigin } from "@/lib/validation";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const POST=accountRoute(async request=>{
  try {sameOrigin(request);} catch(error){return errorResponse(error,403);}
  const body=await request.json().catch(()=>null);
  const zone=readReminderTimeZone(body?.zone);
  if(!zone)return Response.json({error:"Ungültige Zeitzone."},{status:400});
  const now=Date.now();
  return transaction(()=>{
    db.prepare(`INSERT INTO AppointmentReminderProfile(id,zone) VALUES(1,?)
      ON CONFLICT(id) DO UPDATE SET zone=excluded.zone`).run(zone);
    if(validReminderMinutes(body.defaultMinutes)){
      db.prepare("UPDATE AppointmentReminderProfile SET defaultMinutes=? WHERE id=1").run(body.defaultMinutes);
    }
    if(typeof body.emailEnabled==="boolean"){
      db.prepare("UPDATE AppointmentReminderProfile SET emailEnabled=? WHERE id=1").run(Number(body.emailEnabled));
    }
    const due=dueAppointments(db,zone,now);
    if(body.dismiss && due.some(item=>item.id===body.dismiss.id && item.due===body.dismiss.due)){
      db.prepare(`INSERT INTO AppointmentReminderState(todoId,due,shown,dismissed) VALUES(?,?,1,1)
        ON CONFLICT(todoId,due) DO UPDATE SET shown=1,dismissed=1`).run(body.dismiss.id,body.dismiss.due);
    }
    const rows=db.prepare("SELECT todoId,due FROM AppointmentReminderState WHERE dismissed=1").all();
    const dismissed=new Set(rows.map(row=>`${row.todoId}:${row.due}`));
    const notices=due.filter(item=>!dismissed.has(`${item.id}:${item.due}`)).slice(0,100);
    if(body.visible===true){
      db.prepare("UPDATE AppointmentReminderProfile SET seenAt=? WHERE id=1").run(now);
      const mark=db.prepare("INSERT OR IGNORE INTO AppointmentReminderState(todoId,due,shown) VALUES(?,?,1)");
      const update=db.prepare("UPDATE AppointmentReminderState SET shown=1 WHERE todoId=? AND due=? AND shown=0");
      for(const item of notices){mark.run(item.id,item.due);update.run(item.id,item.due);}
    }
    const profile=reminderProfile(db);
    return Response.json({notices,defaultMinutes:profile.defaultMinutes,emailEnabled:!!profile.emailEnabled,
      emailAvailable:Boolean(profile.email && process.env.LIFEMAP_RESEND_KEY && process.env.LIFEMAP_REMINDER_FROM)},
      {headers:{"Cache-Control":"no-store"}});
  });
});
