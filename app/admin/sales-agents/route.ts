import { env } from "cloudflare:workers";
import { z } from "zod";
import { requireOwner } from "@/lib/owner-auth";
import { ensureInquirySalesStorage } from "@/lib/inquiry-sales-storage";
import { transactionalEmailConfigured } from "@/lib/mailersend-transactional";
import { sameOrigin, boundedBody } from "@/lib/lead-request";
import { todayInIndiana } from "@/lib/payment-schedule";
import { type Agent, prepareWorkspace, addAgent, disable, assign, ownerRows, assignedRows, notes } from "@/lib/sales-workspace";
import { ownerView, page, redirect, workspace } from "@/lib/sales-views";

export const dynamic="force-dynamic";
const path="/admin/sales-agents";
const error=(status=400)=>page("Sales agents",'<p>Could not complete this request. Check the details and your owner access.</p><a href="/admin/sales-agents">Back to sales agents</a>',"",status);
async function database() {
  if(!env.DB) throw Error("Missing database");
  await ensureInquirySalesStorage(false);
  await prepareWorkspace(env.DB);
  return env.DB;
}
export async function GET(request:Request) {
  if(!await requireOwner(path)) return error(403);
  try {
    const db=await database();
    const query=new URL(request.url).searchParams;
    if(query.has("preview")) {
      const id=z.string().uuid().safeParse(query.get("preview"));
      if(!id.success) return error(404);
      const agent=await db.prepare("SELECT id,name,horizon FROM sales_agents WHERE id=? AND enabled=1")
        .bind(id.data).first<Pick<Agent,"id"|"name"|"horizon">>();
      if(!agent) return error(404);
      return workspace(agent,await assignedRows(db,agent.id),await notes(db,agent.id),todayInIndiana(),query.get("view")||"Today","","owner-preview");
    }
    const list=await db.prepare("SELECT id,name,email,phone,enabled FROM sales_agents ORDER BY name").all<Agent>();
    const state=query.get("result");
    return ownerView(list.results,await ownerRows(db),state==="created"?"Account created. No invitation sent.":
      state==="exists"?"That email already has an account. No changes made.":state==="saved"?"Changes saved.":"",transactionalEmailConfigured());
  } catch { return error(503); }
}
export async function POST(request:Request) {
  if(!sameOrigin(request)||new URL(request.url).searchParams.has("preview")) return error(403);
  const owner=await requireOwner(path);
  if(!owner) return error(403);
  try {
    const data=new URLSearchParams(await boundedBody(request,4096));
    const db=await database(),action=data.get("action"),id=data.get("id")||"";
    if(action==="create") {
      const name=data.get("name")?.trim()||"",phone=data.get("phone")?.trim()||"";
      const email=z.string().trim().email().max(254).parse(data.get("email")).toLowerCase();
      if(!name || name.length>100 || /[<>\\\r\n]/.test(name) || !/^[0-9+(). -]{0,40}$/.test(phone) || email===owner.email) return error();
      const made=await addAgent(db,name,email,phone,owner.email);
      return redirect(path+"?result="+(made?"created":"exists"));
    }
    if(!id) return error();
    if(action==="disable" && data.get("confirm")==="yes") await disable(db,id);
    else if(action==="enable") await db.prepare("UPDATE sales_agents SET enabled=1 WHERE id=?").bind(id).run();
    else if(action==="assign" && data.has("agent")) {
      if(!(await assign(db,id,data.get("agent")!,owner.email)).meta.changes) return error(409);
    } else return error();
    return redirect(path+"?result=saved");
  } catch {return error();}
}
