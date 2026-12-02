import { accountRoute } from "@/lib/account-route";
import { newCalendarSubscription } from "@/lib/calendar/subscription";
import { db } from "@/lib/db";
import { accountConfig } from "@/lib/private-account";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"no-store"};

export const GET=accountRoute((_request,subject)=>{
  const config=accountConfig();
  if(!subject || config.mode!=="private")return Response.json({available:false,url:null},{headers});
  const row=db.prepare("SELECT token FROM CalendarSubscription WHERE id=1").get() as {token:string} | undefined;
  return Response.json({available:true,url:row ? `${config.origin}/api/calendar-feed?key=${row.token}` : null},{headers});
});

export const POST=accountRoute(async(request,subject)=>{
  const config=accountConfig();
  if(!subject || config.mode!=="private")return Response.json({error:"Für Kalenderabos ist die Online-Version erforderlich."},{status:409,headers});
  const body=await request.json().catch(()=>null);
  if(body?.action==="disable"){
    db.prepare("DELETE FROM CalendarSubscription WHERE id=1").run();
    return Response.json({available:true,url:null},{headers});
  }
  if(body?.action!=="enable")return Response.json({error:"Unbekannte Aktion."},{status:400,headers});
  const token=newCalendarSubscription(config.key,subject);
  db.prepare("INSERT INTO CalendarSubscription (id,token) VALUES (1,?) ON CONFLICT(id) DO NOTHING").run(token);
  const saved=db.prepare("SELECT token FROM CalendarSubscription WHERE id=1").get() as {token:string};
  return Response.json({available:true,url:`${config.origin}/api/calendar-feed?key=${saved.token}`},{headers});
});
