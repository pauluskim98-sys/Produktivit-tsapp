import { exportLifeMapCalendar } from "@/lib/calendar/export";
import { calendarSubscriptionSubject } from "@/lib/calendar/subscription";
import { db, getTodos, withAccountDatabase } from "@/lib/db";
import { accountConfig } from "@/lib/private-account";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex"};
const missing=()=>new Response(null,{status:404,headers});

export async function GET(request:Request) {
  const config=accountConfig();
  if(config.mode!=="private")return missing();
  const token=new URL(request.url).searchParams.get("key") ?? "";
  const subject=calendarSubscriptionSubject(config.key,token);
  if(!subject)return missing();
  return withAccountDatabase(subject,()=>{
    const row=db.prepare("SELECT 1 FROM CalendarSubscription WHERE id=1 AND token=?").get(token);
    if(!row)return missing();
    return new Response(exportLifeMapCalendar(getTodos()),{headers:{...headers,"Content-Type":"text/calendar; charset=utf-8"}});
  });
}
