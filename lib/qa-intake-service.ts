import { env } from "cloudflare:workers";
import { addConsentedSubscriber } from "./mailerlite";
import { sendTripGuideEmailMessage } from "./mailersend-transactional";
import { campaignAttribution, type CampaignAttribution } from "./trip-guide";
import { ensureFollowupHistoryStorage } from "./followup-history";
import { sessionEnd, sessionStart } from "./qa-sessions";
import {
  firstNameFromFullName,
  qaNewsletterConsentText,
  qaSmsConsentText,
  qaTextNumber,
  reminderDueAt,
  sessionForIntake,
  timingLabel,
  qaTripLabel,
  qaPartyLabel,
  type QaIntakeTrip,
  type QaInterest,
  type QaPartySize,
} from "./qa-intake";
import { ensureQaIntakeStorage } from "./qa-intake-storage";
import { sendQaConfirmationEmail, sendQaReminderEmail } from "./qa-intake-email";

export type QaIntakeInput = {
  fullName: string;
  email: string;
  phone: string;
  trip: QaIntakeTrip;
  interests: QaInterest[];
  timing: string;
  partySize: QaPartySize;
  question: string;
  smsConsent: boolean;
  smsSessionDate?: string;
  newsletterConsent: boolean;
  pagePath: string;
  sessionDate: string;
  submissionId: string;
  attribution: CampaignAttribution;
  referralCode: string | null;
};

export async function saveQaIntake(input: QaIntakeInput) {
  if (env.SQUARE_ENV !== "production") throw new Error("Lead intake is available on the production website only.");
  await ensureQaIntakeStorage();
  await ensureFollowupHistoryStorage();
  const db = env.DB!;
  const now = new Date();
  const submittedAt = now.toISOString();
  const email = input.email.trim().toLowerCase();
  const attribution = campaignAttribution(input.attribution);
  const session = sessionForIntake(input.trip, input.sessionDate || undefined, now);
  const isCruise = input.trip === "pandaw";
  const smsPhone = qaTextNumber(input.phone);
  const smsApplies = Boolean(input.smsConsent && smsPhone && session && input.smsSessionDate === session.date &&
    now < reminderDueAt(session));
  let id = crypto.randomUUID();
  const stopToken = crypto.randomUUID();

  const batch = await db.batch([
    db.prepare(`INSERT INTO trip_guide_leads (id,first_name,email,phone,city,travel_timing,referral_code,source,contact_consented_at,stop_token,created_at,guide_email_status,owner_notification_status)
      SELECT ?,?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM trip_guide_submissions WHERE id=?)
      ON CONFLICT DO NOTHING RETURNING id`)
      .bind(id, input.fullName, email, input.phone, "Not provided", input.timing === "not_sure" ? "not_sure" : "not_sure", input.referralCode, "website", submittedAt, stopToken, submittedAt, "pending", "pending", input.submissionId),
    db.prepare(`INSERT INTO trip_guide_submissions (id,lead_id,source,form_id,utm_source,utm_medium,utm_campaign,utm_content,utm_term,audience,campaign_id,ad_set_id,ad_id,marketing_consent,created_at)
      SELECT ?,id,?,?,?,?,?,?,?,?,?,?,?,?,? FROM trip_guide_leads WHERE email=?
      ON CONFLICT(id) DO NOTHING RETURNING id`)
      .bind(input.submissionId, "website", "qa_intake", attribution.utmSource, attribution.utmMedium, attribution.utmCampaign, attribution.utmContent, attribution.utmTerm, attribution.audience, attribution.campaignId, attribution.adSetId, attribution.adId, input.newsletterConsent ? 1 : 0, submittedAt, email),
    db.prepare(`INSERT INTO trip_guide_submission_preferences (submission_id,contact_consent,followup_mode)
      SELECT s.id,1,? FROM trip_guide_submissions s JOIN trip_guide_leads l ON l.id=s.lead_id
      WHERE s.id=? AND l.email=? ON CONFLICT(submission_id) DO NOTHING`)
      .bind(isCruise ? "manual" : "automatic", input.submissionId, email),
  ]);

  const submission = await db.prepare(`SELECT l.id,l.email FROM trip_guide_submissions s JOIN trip_guide_leads l ON l.id=s.lead_id WHERE s.id=?`)
    .bind(input.submissionId).first<{ id: string; email: string }>();
  if (!submission || submission.email !== email) throw new Error("Submission identifier is already in use.");
  id = submission.id;
  const created = Boolean(batch[0].results?.length);
  const inserted = Boolean(batch[1].results?.length);
  if (!inserted) {
    return { created: false, emailStatus: "already_requested", eventId: input.submissionId, leadId: id, sessionDate: session?.date ?? "" };
  }

  await db.prepare(`UPDATE trip_guide_leads SET first_name=?,phone=?,travel_timing=?,source='website',contact_consented_at=? WHERE id=?`)
    .bind(input.fullName, input.phone, "not_sure", submittedAt, id).run();

  const due = session ? reminderDueAt(session) : null;
  const reminderStatus = !session || sessionEnd(session) <= now ? "skipped" : "pending";
  // Final details and retirement of the matching draft commit together.
  await db.batch([
    db.prepare(`INSERT INTO qa_intake_details (
        submission_id,page_path,trip,session_date,session_meet_url,interests,timing,party_size,question,
        sms_consent,sms_consent_text,sms_consent_at,newsletter_consent,newsletter_consent_text,newsletter_consent_at,
        reminder_due_at,reminder_status,confirmation_email_status
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(submission_id) DO NOTHING`)
      .bind(
        input.submissionId, input.pagePath, input.trip, session?.date ?? "", session?.meetUrl ?? "",
        input.interests.join(", "), input.timing, input.partySize, input.question,
        smsApplies ? 1 : 0, smsApplies ? qaSmsConsentText : "", smsApplies ? submittedAt : null,
        input.newsletterConsent ? 1 : 0, input.newsletterConsent ? qaNewsletterConsentText : "", input.newsletterConsent ? submittedAt : null,
        due?.toISOString() ?? null, reminderStatus, "pending",
      ),
    // Use the contact as consented at signup, never a later edit to the shared lead.
    ...(smsApplies && session && due ? [
      db.prepare(`INSERT INTO qa_sms_reminders (submission_id,phone,session_date,due_at)
        VALUES (?,?,?,?) ON CONFLICT DO NOTHING`).bind(input.submissionId, smsPhone, session.date, due.toISOString()),
    ] : []),
    db.prepare("DELETE FROM qa_intake_drafts WHERE submission_id=?").bind(input.submissionId),
  ]);

  if (input.newsletterConsent) {
    const consent = await db.prepare(`UPDATE trip_guide_leads SET marketing_consent=1,marketing_consented_at=?,mailerlite_status='pending'
      WHERE email=? AND (marketing_consent=0 OR mailerlite_status IN ('error','not_configured')) RETURNING id`).bind(submittedAt, email).first();
    if (consent) {
      const [firstName, ...lastName] = input.fullName.trim().split(/\s+/);
      const status = await addConsentedSubscriber({ firstName, lastName: lastName.join(" "), email }, { groupName: "Interest List" });
      await db.prepare("UPDATE trip_guide_leads SET mailerlite_status=? WHERE email=?").bind(status, email).run();
    }
  }

  let emailStatus = "not_configured";
  if (env.MAILERSEND_API_TOKEN?.trim() && env.MAILERSEND_FROM_EMAIL?.trim()) {
    try {
      const sent = await sendQaConfirmationEmail({
        toEmail: email,
        firstName: firstNameFromFullName(input.fullName),
        trip: input.trip,
        pagePath: input.pagePath,
        timing: input.timing,
        session,
      });
      emailStatus = "sent";
      await db.prepare("UPDATE qa_intake_details SET confirmation_email_status='sent' WHERE submission_id=?").bind(input.submissionId).run();
      await db.prepare("UPDATE trip_guide_leads SET guide_email_status='sent',guide_email_sent_at=?,guide_email_message_id=? WHERE id=?")
        .bind(sent.sentAt, sent.messageId, id).run();
    } catch {
      emailStatus = "failed";
      await db.prepare("UPDATE qa_intake_details SET confirmation_email_status='failed' WHERE submission_id=?").bind(input.submissionId).run();
      await db.prepare("UPDATE trip_guide_leads SET guide_email_status='failed' WHERE id=?").bind(id).run();
    }
  } else {
    await db.prepare("UPDATE qa_intake_details SET confirmation_email_status='not_configured' WHERE submission_id=?").bind(input.submissionId).run();
  }

  if (session && reminderStatus === "pending" && due && now >= due && now < sessionStart(session)) {
    await sendOneQaReminder(input.submissionId, now);
  }

  const runtime = env as unknown as Record<string, string | undefined>;
  const ownerEmail = runtime.OWNER_NOTIFICATION_EMAIL?.trim() || runtime.ADMIN_OWNER_EMAIL?.trim();
  if (ownerEmail && env.MAILERSEND_API_TOKEN?.trim() && env.MAILERSEND_FROM_EMAIL?.trim()) {
    try {
      const subject = `${created ? "New" : "Returning"} ${isCruise ? "Pandaw river cruise" : "Vietnam Q&A"} inquiry`;
      const text = [
        subject,
        `Name: ${input.fullName}`,
        `Email: ${email}`,
        `Phone: ${input.phone || "Not provided"}`,
        `Page: ${input.pagePath}`,
        `Trip: ${qaTripLabel(input.trip)}`,
        ...(isCruise ? [] : [`Session: ${session ? `${session.date} ${session.meetUrl}` : "None upcoming"}`]),
        `Interests: ${input.interests.join(", ") || "Not provided"}`,
        `Timing: ${timingLabel(input.trip, input.timing)}`,
        `Party size: ${qaPartyLabel(input.partySize)}`,
        `Question: ${input.question || "Not provided"}`,
        `SMS consent: ${smsApplies ? "Yes" : "No"}`,
        `Newsletter: ${input.newsletterConsent ? "Yes" : "No"}`,
        `Campaign: ${attribution.utmCampaign || "Not provided"}`,
        `Confirmation email: ${emailStatus}`,
        "",
        "Review this inquiry:",
        `https://cookieparadisetravel.com/admin/inquiries/guide/${id}`,
      ].join("\n");
      const escaped = text.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
      await sendTripGuideEmailMessage({
        toEmail: ownerEmail, toName: "Trung",
        subject,
        text,
        html: `<pre style="font:16px/1.65 Arial,sans-serif;color:#000000;white-space:pre-wrap">${escaped}</pre>`,
      });
      await db.prepare("UPDATE trip_guide_leads SET owner_notification_status='sent' WHERE id=?").bind(id).run();
    } catch {
      await db.prepare("UPDATE trip_guide_leads SET owner_notification_status='error' WHERE id=?").bind(id).run();
    }
  }

  return {
    created,
    emailStatus,
    eventId: input.submissionId,
    leadId: id,
    firstName: firstNameFromFullName(input.fullName),
    trip: input.trip,
    sessionDate: session?.date ?? "",
  };
}

export async function sendOneQaReminder(submissionId: string, now = new Date()) {
  await ensureQaIntakeStorage();
  const db = env.DB!;
  const row = await db.prepare(`SELECT d.*, l.email, l.first_name FROM qa_intake_details d
    JOIN trip_guide_submissions s ON s.id=d.submission_id
    JOIN trip_guide_leads l ON l.id=s.lead_id
    WHERE d.submission_id=?`).bind(submissionId).first<{
      submission_id: string; trip: string; session_date: string; reminder_status: string; email: string; first_name: string;
    }>();
  if (!row || row.reminder_status !== "pending") return false;
  const session = sessionForIntake(row.trip as QaIntakeTrip, row.session_date || undefined, now);
  if (!session || sessionStart(session) <= now) {
    await db.prepare("UPDATE qa_intake_details SET reminder_status='skipped' WHERE submission_id=? AND reminder_status='pending'").bind(submissionId).run();
    return false;
  }
  const claim = await db.prepare("UPDATE qa_intake_details SET reminder_status='sending',reminder_claimed_at=? WHERE submission_id=? AND reminder_status='pending' RETURNING submission_id")
    .bind(now.toISOString(), submissionId).first();
  if (!claim) return false;
  try {
    const sent = await sendQaReminderEmail({
      toEmail: row.email,
      firstName: firstNameFromFullName(row.first_name),
      trip: row.trip,
      session,
    });
    await db.prepare("UPDATE qa_intake_details SET reminder_status='sent',reminder_sent_at=?,reminder_message_id=? WHERE submission_id=?")
      .bind(sent.sentAt, sent.messageId, submissionId).run();
    return true;
  } catch {
    await db.prepare("UPDATE qa_intake_details SET reminder_status='failed' WHERE submission_id=?").bind(submissionId).run();
    return false;
  }
}

export async function sendDueQaReminders(now = new Date()) {
  const result = { sent: 0, failed: 0, skipped: 0 };
  if (env.INQUIRY_REMINDERS_ENABLED !== "true" || env.SQUARE_ENV !== "production") return result;
  if (!env.MAILERSEND_API_TOKEN?.trim() || !env.MAILERSEND_FROM_EMAIL?.trim()) return { ...result, paused: true };
  await ensureQaIntakeStorage();
  const { results } = await env.DB!.prepare(`SELECT submission_id FROM qa_intake_details
    WHERE reminder_status='pending' AND reminder_due_at IS NOT NULL AND reminder_due_at<=?
    ORDER BY reminder_due_at LIMIT 25`).bind(now.toISOString()).all<{ submission_id: string }>();
  for (const row of results) {
    const sent = await sendOneQaReminder(row.submission_id, now);
    if (sent) result.sent++;
    else result.skipped++;
  }
  return result;
}
