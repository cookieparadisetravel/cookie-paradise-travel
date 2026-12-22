import { env } from "cloudflare:workers";
import { sameOrigin, boundedBody } from "@/lib/lead-request";
import { sendPreparationEmail } from "@/lib/mailersend-transactional";
import { todayInIndiana } from "@/lib/payment-schedule";
import { assignedRows, digest, edit, issue, notes, session, verify } from "@/lib/sales-workspace";
import { loadSpace, parseSpace, saveSpace } from "@/lib/agent-inspiration";
import { page, redirect, signIn, workspace } from "@/lib/sales-views";

export const dynamic="force-dynamic";
const path="/sales-agent",login="__Host-cpt-sales",pending="__Host-cpt-challenge";
function cookie(req:Request,name:string) {
  return req.headers.get("cookie")?.split(";").map(v=>v.trim()).find(v=>v.startsWith(name+"="))?.slice(name.length+1)||"";
}
function set(r:Response,name:string,value:string,seconds:number) {
  r.headers.append("Set-Cookie",name+"="+value+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age="+seconds);
  return r;
}
function failure(status=400) {
  return page("Please try again",'<h1>We couldn’t save that change.</h1><p>Check the details and reload your assigned leads. A record may have changed or been reassigned.</p><a href="/sales-agent">Return to your dashboard</a>',"",status);
}
export async function GET(req:Request) {
  const token=cookie(req,login);
  if(!token) return signIn();
  try {
    const db=env.DB!,agent=await session(db,token);
    if(!agent) return set(signIn(),login,"",0);
    const query=new URL(req.url).searchParams;
    const view=query.get("view")||"Today";
    const personal=view==="Leads"||view==="Bookings"?undefined:await loadSpace(db,agent.id);
    return workspace(agent,await assignedRows(db,agent.id),await notes(db,agent.id),todayInIndiana(),view,
      query.get("saved")==="lead"?"Lead saved.":query.get("saved")==="view"?"Today view updated.":query.get("saved")==="space"?"Your changes are saved.":"","agent",personal);
  } catch {return failure(503);}
}
export async function POST(req:Request) {
  if(!sameOrigin(req)) return failure(403);
  const media=req.headers.get("content-type")?.split(";")[0].trim();
  if(media==="application/json") {
    const db=env.DB!,agent=await session(db,cookie(req,login));
    if(!agent) return failure(401);
    try {
      const body=JSON.parse(await boundedBody(req,1250000));
      if(body.account!==agent.id || !Number.isSafeInteger(body.revision) || body.revision<0) return failure(409);
      const saved=await saveSpace(db,agent.id,body.revision,parseSpace(body.space));
      return saved?new Response(null,{status:204}):failure(409);
    } catch { return failure(); }
  }
  if(media!=="application/x-www-form-urlencoded") return failure(403);
  try {
    const db=env.DB!,data=new URLSearchParams(await boundedBody(req,66000));
    const value=(key:string)=>(data.get(key)||"").trim(),action=value("action");
    if(action==="request") {
      const nonce=await issue(db,value("email").slice(0,255),req.headers.get("CF-Connecting-IP")||"unknown",async(agent,code)=>{
        const text="Your Cookie Paradise Travel sales sign-in code is "+code+". It expires in 10 minutes. Never share it. If you did not request this, ignore this email.";
        await sendPreparationEmail({toEmail:agent.email,toName:agent.name,subject:"Your sales dashboard sign-in code",privateLink:true,
          text,html:"<p>"+text+"</p>"});
      });
      return set(signIn(true),pending,nonce,600);
    }
    if(action==="verify") {
      const token=await verify(db,cookie(req,pending),value("code"));
      return token?set(set(redirect(path),login,token,28800),pending,"",0):signIn(true,true);
    }
    const token=cookie(req,login);
    if(action==="logout") {
      await db.prepare("DELETE FROM sales_agent_sessions WHERE digest=?").bind(await digest(token)).run();
      return set(set(redirect(path),login,"",0),pending,"",0);
    }
    const agent=await session(db,token);
    if(!agent) return redirect(path);
    if(action==="horizon" && ["0","3","7"].includes(value("days"))) {
      await db.prepare("UPDATE sales_agents SET horizon=? WHERE id=? AND enabled=1").bind(Number(value("days")),agent.id).run();
      return redirect(path+"?saved=view");
    }
    if(action!=="save" || [...data.keys()].some(key=>!["action","id","updated","name","phone","stage","interest","next","due","note"].includes(key))) return failure();
    const saved=await edit(db,agent.id,value("id"),value("updated"),{name:value("name"),phone:value("phone"),
      stage:value("stage"),interest:value("interest"),action:value("next"),due:value("due"),note:value("note")});
    return saved?redirect(path+"?view=Leads&saved=lead"):failure(409);
  } catch {return failure(503);}
}
