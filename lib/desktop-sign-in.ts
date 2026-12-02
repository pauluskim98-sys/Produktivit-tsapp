import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { randomToken } from "./private-account.ts";

export const desktopSignInCookie="__Host-lifemap_desktop";
export const validDesktopToken=(token:string)=>/^[a-zA-Z0-9_-]{43}$/.test(token);
const digest=(token:string)=>createHash("sha256").update(token).digest("hex");

function useGrants<T>(callback:(db:DatabaseSync)=>T):T {
  const folder=dirname(process.env.DATABASE_PATH || join(process.cwd(),"data","raum.sqlite"));
  mkdirSync(folder,{recursive:true});
  const db=new DatabaseSync(join(folder,"desktop-sign-in.sqlite"));
  try{
    db.exec("PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS Grant (ticket TEXT PRIMARY KEY, verifier TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL, subject TEXT)");
    return callback(db);
  }finally{db.close();}
}

export function beginDesktopSignIn(){
  const ticket=randomToken(),verifier=randomToken(),now=Date.now();
  useGrants(db=>{
    db.prepare("DELETE FROM Grant WHERE expires<=?").run(now);
    const result=db.prepare("INSERT INTO Grant(ticket,verifier,expires) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM Grant)<500")
      .run(digest(ticket),digest(verifier),now+300000);
    if(result.changes!==1)throw Error("Zu viele Anmeldungen. Bitte versuche es später erneut.");
  });
  return {ticket,verifier};
}

export function hasDesktopSignIn(ticket:string){
  return validDesktopToken(ticket) && useGrants(db=>!!db.prepare("SELECT 1 FROM Grant WHERE ticket=? AND expires>? AND subject IS NULL").get(digest(ticket),Date.now()));
}

export function completeDesktopSignIn(ticket:string,subject:string){
  return validDesktopToken(ticket) && useGrants(db=>db.prepare("UPDATE Grant SET subject=? WHERE ticket=? AND expires>? AND subject IS NULL")
    .run(subject,digest(ticket),Date.now()).changes===1);
}

export function takeDesktopSignIn(verifier:string):{status:"pending"|"expired"|"ready";subject?:string}{
  if(!validDesktopToken(verifier))return {status:"expired"};
  return useGrants(db=>{
    const id=digest(verifier),now=Date.now();
    const row=db.prepare("DELETE FROM Grant WHERE verifier=? AND expires>? AND subject IS NOT NULL RETURNING subject").get(id,now);
    if(row)return {status:"ready",subject:String(row.subject)};
    return {status:db.prepare("SELECT 1 FROM Grant WHERE verifier=? AND expires>?").get(id,now)?"pending":"expired"};
  });
}
