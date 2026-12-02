import test from "node:test";
import assert from "node:assert/strict";
import { issueSession, randomToken, sessionSubject } from "../lib/private-account.ts";
import { calendarSubscriptionSubject, newCalendarSubscription } from "../lib/calendar/subscription.ts";

test("only verified session signatures select a Google subject", async () => {
  const key=randomToken(), subject="google-user-100";
  const value=await issueSession(key,subject);
  assert.equal(await sessionSubject(value,key),subject);
  assert.equal(await sessionSubject(await issueSession(key,"google-user-101"),key),"google-user-101");
  assert.equal(await sessionSubject(value,randomToken()),null);
  assert.equal(await sessionSubject((value[0]==="a"?"b":"a")+value.slice(1),key),null);
  assert.equal(await sessionSubject(undefined,key),null);
});

test("calendar subscription tokens are opaque, purpose-bound and reject modification", async()=>{
  const key=randomToken(),subject="calendar-test-subject";
  const token=newCalendarSubscription(key,subject);
  assert.equal(calendarSubscriptionSubject(key,token),subject);
  assert.notEqual(newCalendarSubscription(key,subject),token);
  assert.equal(Buffer.from(token,"base64url").includes(Buffer.from(subject)),false);
  assert.equal(calendarSubscriptionSubject(randomToken(),token),null);
  assert.equal(calendarSubscriptionSubject(key,(token.startsWith("A")?"B":"A")+token.slice(1)),null);
  assert.equal(await sessionSubject(token,key),null);
});
