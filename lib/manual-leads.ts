import { env } from "cloudflare:workers";
import { ensureTripGuideStorage } from "./trip-guide-storage";
import { ensureInquirySalesStorage } from "./inquiry-sales-storage";
import { normalizedLeadPhone, type ManualLeadInput } from "./manual-lead-input.ts";

type Contact = { id: string | number; email: string; phone: string; kind: "guide" | "booking" };
export class DuplicateManualLead extends Error {
  constructor(public href: string) { super("This contact already exists. Open the existing inquiry to update it."); }
}

export async function createManualLead(input: ManualLeadInput, owner: string) {
  await ensureTripGuideStorage();
  await ensureInquirySalesStorage(false);
  const db = env.DB!;
  const digest = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(input)));
  const fingerprint = JSON.stringify({fingerprint:Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join(""),createdBy:owner});
  const saved = await db.prepare("SELECT details_json FROM inquiry_followup_history WHERE id=? AND event='manual_lead_created'").bind(`manual_${input.id}`).first<{details_json: string}>();
  if (saved) {
    if (saved.details_json !== fingerprint) throw new Error("This submission has already been used. Reload and try again.");
    return input.id;
  }
  const { results } = await db.prepare(`SELECT id,email,phone,'guide' AS kind FROM trip_guide_leads
    UNION ALL SELECT id,email,phone,'booking' AS kind FROM booking_requests WHERE square_environment='production'`).all<Contact>();
  const duplicate = results.find(row => (input.email && row.email.trim().toLowerCase() === input.email)
    || (input.phone && row.phone && normalizedLeadPhone(row.phone) === normalizedLeadPhone(input.phone)));
  if (duplicate) throw new DuplicateManualLead(`/admin/inquiries/${duplicate.kind === "guide" ? "guide/" : ""}${duplicate.id}`);
  const now = new Date().toISOString(), salesId = `g_${input.id}`;
  // One transaction: contact, provenance, manual follow-up, dated private note and audit.
  // Empty email means not provided. No consent, email send or subscription is inferred.
  const statements = [
    db.prepare(`INSERT INTO trip_guide_leads
      (id,first_name,email,phone,city,travel_timing,source,status,contact_consented_at,marketing_consent,
       guide_email_status,owner_notification_status,mailerlite_status,stop_token,created_at)
      VALUES (?,?,?,?,'Not provided',?,?,'new','',0,'not_requested','not_requested','not_requested',?,?)`)
      .bind(input.id,input.name,input.email,input.phone,input.timing,input.source,crypto.randomUUID(),now),
    db.prepare(`INSERT INTO trip_guide_submissions (id,lead_id,source,form_id,created_at) VALUES (?,?,?,'owner_manual_entry',?)`)
      .bind(input.id,input.id,input.source,now),
    db.prepare(`INSERT INTO trip_guide_submission_preferences (submission_id,contact_consent,followup_mode) VALUES (?,0,'manual')`).bind(input.id),
    db.prepare(`INSERT INTO inquiry_sales (id,guide_lead_id,next_action,follow_up_date,created_at,updated_at) VALUES (?,?,?,?,?,?)`)
      .bind(salesId,input.id,input.nextAction,input.followUpDate,now,now),
    db.prepare(`INSERT INTO inquiry_lead_sources (sales_id,source,updated_by,updated_at) VALUES (?,?,?,?)`)
      .bind(salesId,input.leadSource || (input.source === "manual_facebook" ? "Facebook" : "Unknown"),owner,now),
    db.prepare(`INSERT INTO inquiry_followup_history (id,guide_lead_id,cycle_id,event,status,created_at,details_json)
      VALUES (?,?,'sales','manual_lead_created','recorded',?,?)`).bind(`manual_${input.id}`,input.id,now,fingerprint),
    db.prepare(`INSERT INTO inquiry_sales_notes (id,sales_id,body,created_by,created_at) VALUES (?,?,?,?,?)`)
      .bind(`manual_${input.id}`,salesId,`Manually added by owner.${input.note ? `\n\n${input.note}` : ""}`,owner,now),
  ];
  try { await db.batch(statements); }
  catch (error) {
    // Concurrent retry or duplicate email: never overwrite another contact's history.
    const retry = await db.prepare("SELECT details_json FROM inquiry_followup_history WHERE id=?").bind(`manual_${input.id}`).first<{details_json:string}>();
    if (retry?.details_json === fingerprint) return input.id;
    if (input.email) {
      const existing = await db.prepare("SELECT id FROM trip_guide_leads WHERE email=?").bind(input.email).first<{id:string}>();
      if (existing) throw new DuplicateManualLead(`/admin/inquiries/guide/${existing.id}`);
    }
    throw error;
  }
  return input.id;
}
