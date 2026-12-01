import { requireOwner } from "@/lib/owner-auth";
import { boundedVisaBody, sameVisaOrigin, visaHeaders } from "@/lib/visa-information";
import { preparationDb } from "@/lib/booking-preparation-storage";
import { buildPreparationEmail, flightUpdateSchema } from "@/lib/booking-preparation";
import { transactionalEmailConfigured } from "@/lib/mailersend-transactional";
import { travelDisclosureText } from "@/lib/travel-disclosures";

export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: visaHeaders });
type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, context: Context) {
  if (!await requireOwner("/admin/inquiries")) return json({ error: "Not authorized." }, 403);
  const { id } = await context.params;
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) return json({ error: "Invalid booking." }, 400);
  try {
    const db = await preparationDb();
    const booking = await db.prepare("SELECT departure,square_environment,status,square_deposit_invoice_status FROM booking_requests WHERE id=?").bind(Number(id)).first<{departure: string; square_environment: string; status: string; square_deposit_invoice_status: string}>();
    if (!booking) return json({ error: "Booking not found." }, 404);
    const rows = (await db.prepare(`SELECT t.id,t.first_name,t.last_name,t.email,t.traveler_type,t.guardian_legal_name,
      COALESCE(f.status,'not_started') AS flight_status,COALESCE(f.arrival_details,'') AS arrival_details,
      COALESCE(f.departure_details,'') AS departure_details,COALESCE(f.notes,'') AS notes,COALESCE(f.version,0) AS version,f.updated_at,
      e.status AS email_status,e.created_at AS email_created_at,e.sent_at AS email_sent_at
      FROM travelers t LEFT JOIN traveler_flights f ON f.traveler_id=t.id AND f.booking_id=t.booking_request_id
      LEFT JOIN preparation_emails e ON e.id=(SELECT id FROM preparation_emails WHERE traveler_id=t.id AND booking_id=t.booking_request_id ORDER BY created_at DESC,id DESC LIMIT 1)
      WHERE t.booking_request_id=? ORDER BY t.id`).bind(Number(id)).all<{id: number; first_name: string; last_name: string; email: string; traveler_type: string; guardian_legal_name: string | null}>()).results;
    const booked = booking.status === "reserved" || ["partially_paid", "paid"].includes(booking.square_deposit_invoice_status.toLowerCase());
    const sendingEnabled = booking.square_environment === "production" && booked && transactionalEmailConfigured();
    return json({ sendingEnabled, sendingNote: booking.square_environment !== "production" ? "Checklist emails are disabled for test bookings." : !booked ? "Checklist emails are available after the booking is reserved or a payment is recorded." : !transactionalEmailConfigured() ? "Email sending is not configured." : "Preview the checklist, then send it to the selected traveler.",
      travelers: rows.map(row => ({ ...row, preview: { ...buildPreparationEmail({ firstName: row.traveler_type === "minor" ? row.guardian_legal_name || "parent or guardian" : row.first_name, departure: booking.departure }), footer: travelDisclosureText() } })) });
  } catch { return json({ error: "Unable to load travel preparation." }, 503); }
}

export async function POST(request: Request, context: Context) {
  const owner = await requireOwner("/admin/inquiries");
  if (!owner || !sameVisaOrigin(request)) return json({ error: "Not authorized." }, 403);
  const { id } = await context.params;
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) return json({ error: "Invalid booking." }, 400);
  const parsed = await boundedVisaBody(request, 15000).then(body => flightUpdateSchema.safeParse(JSON.parse(new TextDecoder().decode(body)))).catch(() => null);
  if (!parsed?.success) return json({ error: "Check the flight details. Both arrival and return are needed before marking the itinerary checked." }, 400);
  const input = parsed.data;
  try {
    const db = await preparationDb();
    if (!await db.prepare("SELECT id FROM travelers WHERE id=? AND booking_request_id=?").bind(input.travelerId, Number(id)).first()) return json({ error: "Traveler not found in this booking." }, 404);
    const now = new Date().toISOString();
    const result = input.version === 0
      ? await db.prepare("INSERT OR IGNORE INTO traveler_flights(traveler_id,booking_id,status,arrival_details,departure_details,notes,version,updated_at,updated_by) VALUES (?,?,?,?,?,?,1,?,?)").bind(input.travelerId, Number(id), input.status, input.arrivalDetails, input.departureDetails, input.notes, now, owner.email).run()
      : await db.prepare("UPDATE traveler_flights SET status=?,arrival_details=?,departure_details=?,notes=?,version=version+1,updated_at=?,updated_by=? WHERE traveler_id=? AND booking_id=? AND version=?").bind(input.status, input.arrivalDetails, input.departureDetails, input.notes, now, owner.email, input.travelerId, Number(id), input.version).run();
    if (!result.meta.changes) return json({ error: "These flight details changed in another window. Reload the section before saving." }, 409);
    return json({ saved: true });
  } catch { return json({ error: "Unable to save flight details." }, 503); }
}
