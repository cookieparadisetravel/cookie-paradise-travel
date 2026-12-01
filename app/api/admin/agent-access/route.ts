import { requireOwner } from "@/lib/owner-auth";
import { sameOrigin, boundedBody } from "@/lib/lead-request";
import { agentAccessOverview, createAgentCredential, revokeAgentCredential } from "@/lib/agent-access";
import { z } from "zod";
const json = (data:unknown,status=200) => Response.json(data,{status,headers:{"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"}});
export async function GET() {
  if (!await requireOwner("/admin/agent-access")) return json({error:"Not authorized."},403);
  try { return json(await agentAccessOverview()); } catch { return json({error:"Access settings unavailable."},503); }
}
export async function POST(request:Request) {
  if (!sameOrigin(request)) return json({error:"Not authorized."},403);
  const owner = await requireOwner("/admin/agent-access");
  if (!owner) return json({error:"Not authorized."},403);
  const schema = z.discriminatedUnion("action",[
    z.object({action:z.literal("create"),confirmAccess:z.literal(true)}).strict(),
    z.object({action:z.literal("revoke"),id:z.string().uuid()}).strict(),
  ]);
  let data;
  try { data = schema.parse(JSON.parse(await boundedBody(request,1024))); } catch { return json({error:"Invalid access request."},400); }
  try {
    if (data.action === "create") return json(await createAgentCredential(owner.email),201);
    await revokeAgentCredential(data.id); return json({ok:true});
  } catch { return json({error:"The access change could not be completed. Refresh before trying again."},503); }
}
