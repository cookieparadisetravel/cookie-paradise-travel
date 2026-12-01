import { z } from "zod";
import { requireOwner } from "@/lib/owner-auth";
import { boundedVisaBody, sameVisaOrigin, visaHeaders } from "@/lib/visa-information";
import { preparationDb } from "@/lib/booking-preparation-storage";
import { buildPreparationEmail } from "@/lib/booking-preparation";
import { sendPreparationEmail, transactionalEmailConfigured } from "@/lib/mailersend-transactional";

export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: visaHeaders });
const schema = z.object({ travelerId: z.number().int().positive(), operationId: z.string().uuid(), expectedEmail: z.string().email() }).strict();
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const owner = await requireOwner("/admin/inquiries");
  if (!owner || !sameVisaOrigin(request)) return json({ error: "Not authorized." }, 403);
  const { id } = await context.params;
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) return json({ error: "Invalid booking." }, 400);
  let input: z.infer<typeof schema>;
  try { input = schema.parse(JSON.parse(new TextDecoder().decode(await boundedVisaBody(request, 2000)))); }
  catch { return json({ error: "Invalid request." }, 400); }
  try {
    const db = await preparationDb();
    const traveler = await db.prepare(`SELECT t.first_name,t.last_name,t.email,t.traveler_type,t.guardian_legal_name,b.departure,b.square_environment,b.status,b.square_deposit_invoice_status
      FROM travelers t JOIN booking_requests b ON b.id=t.booking_request_id WHERE t.id=? AND b.id=?`).bind(input.travelerId, Number(id)).first<{first_name: string; last_name: string; email: string; traveler_type: string; guardian_legal_name: string | null; departure: string; square_environment: string; status: string; square_deposit_invoice_status: string}>();
    if (!traveler) return json({ error: "Traveler not found in this booking." }, 404);
    if (traveler.email !== input.expectedEmail) return json({ error: "The recipient changed. Reload and preview again." }, 409);
    if (traveler.square_environment !== "production" || !(traveler.status === "reserved" || ["partially_paid", "paid"].includes(traveler.square_deposit_invoice_status.toLowerCase()))) return json({ error: "Send checklists only for reserved production bookings or bookings with a recorded payment." }, 409);
    if (!transactionalEmailConfigured()) return json({ error: "Email sending is not configured." }, 503);
    const previous = await db.prepare("SELECT status,booking_id,traveler_id,recipient_email FROM preparation_emails WHERE id=?").bind(input.operationId).first<{status: string; booking_id: number; traveler_id: number; recipient_email: string}>();
    if (previous) {
      if (previous.booking_id === Number(id) && previous.traveler_id === input.travelerId && previous.recipient_email === traveler.email && previous.status === "accepted") return json({ accepted: true });
      return json({ error: "This send has already been attempted. Check email activity before sending again." }, 409);
    }
    const now = new Date().toISOString();
    const claim = await db.prepare(`INSERT OR IGNORE INTO preparation_emails(id,booking_id,traveler_id,recipient_email,status,created_at,created_by)
      SELECT ?,?,?,?,'sending',?,? WHERE NOT EXISTS(SELECT 1 FROM preparation_emails WHERE traveler_id=? AND booking_id=? AND created_at>?)`).bind(input.operationId, Number(id), input.travelerId, traveler.email, now, owner.email, input.travelerId, Number(id), new Date(Date.now() - 90000).toISOString()).run();
    if (!claim.meta.changes) return json({ error: "A checklist was just sent or is being processed. Wait before sending another." }, 409);
    try {
      const name = traveler.traveler_type === "minor" ? traveler.guardian_legal_name || "Parent or guardian" : traveler.first_name;
      const result = await sendPreparationEmail({ toEmail: traveler.email, toName: name, ...buildPreparationEmail({ firstName: name, departure: traveler.departure }) });
      await db.prepare("UPDATE preparation_emails SET status='accepted',sent_at=?,message_id=? WHERE id=?").bind(result.sentAt, result.messageId, input.operationId).run();
      return json({ accepted: true });
    } catch {
      await db.prepare("UPDATE preparation_emails SET status='unconfirmed' WHERE id=?").bind(input.operationId).run();
      return json({ error: "Email delivery is unconfirmed. Check MailerSend activity before sending again." }, 503);
    }
  } catch { return json({ error: "Unable to confirm the send. Refresh and check email activity before trying again." }, 503); }
}
