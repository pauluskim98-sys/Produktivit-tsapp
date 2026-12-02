import { NextResponse, type NextRequest } from "next/server";
import { beginDesktopSignIn, desktopSignInCookie, takeDesktopSignIn } from "@/lib/desktop-sign-in";
import { accountConfig, issueSession, sessionCookie } from "@/lib/private-account";

export const runtime="nodejs";
const headers={"Cache-Control":"no-store"};

export async function POST(request:NextRequest){
  const cfg=accountConfig();
  if(cfg.mode!=="private" || request.headers.get("origin")!==cfg.origin)
    return NextResponse.json({error:"Online-Anmeldung ist nicht verfügbar."},{status:403,headers});
  const body=await request.json().catch(()=>null);
  const cookie={path:"/",secure:true,httpOnly:true,sameSite:"lax"} as const;
  if(body?.action==="start"){
    try {
      const {ticket,verifier}=beginDesktopSignIn();
      const result=NextResponse.json({url:`/api/auth/google?desktop=${ticket}`},{headers});
      result.cookies.set(desktopSignInCookie,verifier,{...cookie,maxAge:300});
      return result;
    }catch(error){return NextResponse.json({error:(error as Error).message},{status:429,headers});}
  }
  if(body?.action!=="check")return NextResponse.json({error:"Unbekannte Aktion."},{status:400,headers});
  const {status,subject}=takeDesktopSignIn(request.cookies.get(desktopSignInCookie)?.value ?? "");
  const result=NextResponse.json({status},{headers});
  if(status!=="pending")result.cookies.set(desktopSignInCookie,"",{...cookie,maxAge:0});
  if(subject)result.cookies.set(sessionCookie,await issueSession(cfg.key,subject),{...cookie,maxAge:7*86400});
  return result;
}
