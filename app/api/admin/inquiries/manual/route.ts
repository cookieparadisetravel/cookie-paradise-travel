import { requireOwner } from "@/lib/owner-auth";
import { boundedBody, sameOrigin } from "@/lib/lead-request";
import { manualLeadSchema } from "@/lib/manual-lead-input";
import { createManualLead, DuplicateManualLead } from "@/lib/manual-leads";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({error:"Forbidden."},{status:403});
  const owner = await requireOwner("/admin/inquiries");
  if (!owner) return Response.json({error:"Forbidden."},{status:403});
  let value: unknown;
  try { value = JSON.parse(await boundedBody(request,24000)); }
  catch { return Response.json({error:"Invalid request."},{status:400}); }
  const parsed = manualLeadSchema.safeParse(value);
  if (!parsed.success) return Response.json({error:parsed.error.issues[0]?.message || "Check the contact details."},{status:400});
  try {
    const id = await createManualLead(parsed.data,owner.email);
    return Response.json({id,href:`/admin/inquiries/guide/${id}`},{status:201,headers:{"Cache-Control":"private, no-store"}});
  } catch (error) {
    if (error instanceof DuplicateManualLead) return Response.json({error:error.message,href:error.href},{status:409});
    console.error("Manual lead save failed",error);
    return Response.json({error:"The lead could not be saved. Try again; duplicate submissions are protected."},{status:500});
  }
}
