import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { isGoogleSubject } from "../private-account.ts";

const keyFor = (secret:string) => createHmac("sha256",secret).update("lifemap/calendar-subscription/v1").digest();

export function newCalendarSubscription(secret:string, subject:string):string {
  const iv=randomBytes(12);
  const cipher=createCipheriv("aes-256-gcm",keyFor(secret),iv);
  const value=Buffer.concat([cipher.update(subject,"utf8"),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),value]).toString("base64url");
}

export function calendarSubscriptionSubject(secret:string, token:string):string | null {
  if(!/^[A-Za-z0-9_-]{38,378}$/.test(token))return null;
  try {
    const bytes=Buffer.from(token,"base64url");
    if(bytes.toString("base64url")!==token)return null;
    const cipher=createDecipheriv("aes-256-gcm",keyFor(secret),bytes.subarray(0,12));
    cipher.setAuthTag(bytes.subarray(12,28));
    const subject=Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString("utf8");
    return isGoogleSubject(subject)?subject:null;
  } catch {return null;}
}
