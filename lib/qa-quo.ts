import { env } from "cloudflare:workers";
import { qaSessions, qaTrips, sessionStart } from "./qa-sessions";
import { ensureQaIntakeStorage } from "./qa-intake-storage";
import { qaSmsConsentText, reminderDueAt } from "./qa-intake";

const sender = "+18129004334";
const endpoint = "https://api.quo.com";
type Line = { id: string; phoneNumber: string; restrictions?: { messaging?: { US?: string } } };
type Sender = { id: string; key: string };

function headers(key: string) {
  return { Authorization: key, "Quo-Api-Version": "2026-03-30", "Content-Type": "application/json" };
}

type SenderState = { id: string; issue?: never } | { id: null; issue: string };
const lineUnavailable = "Quo did not return the travel line. Check that the key belongs to the travel workspace.";
const missingPermission = "Quo returned the travel line without US messaging permissions. Check the number’s messaging settings in Quo.";
const invalidResponse = "Quo returned an unexpected phone number response. Check the API version and response format.";

// This Worker's compatibility date predates redirect: "error". Use manual on
// every Quo request and reject non-success responses without following redirects.
async function checkLine(key: string): Promise<SenderState> {
  try {
    const url = new URL(endpoint + "/phone-numbers");
    url.searchParams.set("include", "restrictions");
    url.searchParams.set("phoneNumber", sender);
    const res = await fetch(url.toString(), {
      headers: headers(key), signal: AbortSignal.timeout(8000), redirect: "manual",
    });
    if (!res.ok) {
      if (res.status === 401) return { id: null, issue: "Quo rejected the API key (401). Update the QUO_API_KEY secret with the key value from Quo and deploy." };
      if (res.status === 403) return { id: null, issue: "Quo denied access to phone numbers (403). Check the key’s workspace and permissions." };
      if (res.status === 429) return { id: null, issue: "Quo is limiting requests (429). Wait a minute and reload this page." };
      return { id: null, issue: `Quo could not check the phone number (HTTP ${res.status}). Try again later.` };
    }
    const body = await res.json().catch(() => null) as { data?: Line[] } | null;
    if (!Array.isArray(body?.data)) return { id: null, issue: invalidResponse };
    const line = body.data.find(n => n?.phoneNumber === sender);
    if (!line) return { id: null, issue: lineUnavailable };
    if (typeof line.id !== "string" || !line.id.startsWith("PN")) return { id: null, issue: invalidResponse };
    const permission = line.restrictions?.messaging?.US;
    if (!permission) return { id: null, issue: missingPermission };
    if (permission !== "unrestricted") return { id: null, issue: "Quo reports a US texting restriction on the travel line. Check its carrier registration in Quo." };
    return { id: line.id };
  } catch (error) {
    return { id: null, issue: error instanceof Error && error.name === "TimeoutError"
      ? "The Quo phone number check timed out. Reload the page to retry."
      : "The website could not reach Quo. Reload this page to try again." };
  }
}

// Cache only the verified inbox ID or a safe message. Never cache keys or provider responses.
let cached: { until: number; result: SenderState } | undefined;
async function inspectSender(refresh = false): Promise<{ sender: Sender | null; issue?: string }> {
  const config = env as typeof env & { QA_QUO_SMS_ENABLED?: string; QUO_API_KEY?: string };
  const key = config.QUO_API_KEY?.trim();
  if (!key) return { sender: null, issue: "The live Worker cannot read QUO_API_KEY. Check the production Worker’s Variables and Secrets and deploy." };
  if (config.QA_QUO_SMS_ENABLED?.trim() !== "true") return { sender: null, issue: "Texting is off. Set QA_QUO_SMS_ENABLED to true in the production Worker and deploy." };
  if (env.SQUARE_ENV !== "production") return { sender: null, issue: "Text reminders run only on the production website." };
  if (env.INQUIRY_REMINDERS_ENABLED !== "true") return { sender: null, issue: "Automatic reminders are paused. Check the existing reminder settings." };
  if (!env.DB) return { sender: null, issue: "The reminder database is unavailable. Check the Worker’s DB binding." };
  if (refresh || !cached || cached.until <= Date.now()) {
    const result = await checkLine(key);
    cached = { until: Date.now() + (result.id ? 300000 : 30000), result };
  }
  const { id, issue } = cached.result;
  return id ? { sender: { key, id } } : { sender: null, issue };
}

// Called only after requireOwner. The public signup route receives a boolean.
export async function qaSmsOwnerStatus() {
  const result = await inspectSender(true);
  return { ready: Boolean(result.sender), message: result.issue ?? "Quo verified US texting access for the travel number. No text was sent." };
}

export async function qaTextingReady() {
  return Boolean((await inspectSender()).sender);
}

async function optedOut(key: string, to: string) {
  const url = new URL(endpoint + "/opt-outs");
  url.searchParams.set("phoneNumber", to);
  const res = await fetch(url, { headers: headers(key), signal: AbortSignal.timeout(4000), redirect: "manual" });
  if (!res.ok) throw new Error("Cannot check text preferences");
  const body = await res.json() as { data: { phoneNumber: string; optedOut: boolean }[] };
  const match = body.data.find(x => x.phoneNumber === to);
  if (typeof match?.optedOut !== "boolean") throw new Error("Unknown text preference");
  return match.optedOut;
}

type Job = { submission_id: string; phone: string; session_date: string; trip: string; session_meet_url: string };
export async function sendDueQaTexts(now = new Date()) {
  const result = { accepted: 0, skipped: 0, failed: 0 };
  const { sender: line } = await inspectSender();
  if (!line) return result;
  await ensureQaIntakeStorage();
  const db = env.DB!;
  // No backfill. Only a new, explicit Q&A text request creates a job.
  const { results } = await db.prepare(`SELECT j.submission_id,j.phone,j.session_date,d.trip,d.session_meet_url
    FROM qa_sms_reminders j JOIN qa_intake_details d ON d.submission_id=j.submission_id
    WHERE j.status='pending' AND j.due_at<=? AND d.sms_consent=1 AND d.sms_consent_at IS NOT NULL
      AND d.sms_consent_text=? AND d.session_date=j.session_date
    ORDER BY j.due_at LIMIT 25`).bind(now.toISOString(), qaSmsConsentText).all<Job>();
  for (const job of results) {
    const session = qaSessions.find(s => s.date === job.session_date && s.meetUrl === job.session_meet_url &&
      (job.trip === s.trip || job.trip === "undecided"));
    const finish = async (status: string, id: string | null = null) => {
      await db.prepare("UPDATE qa_sms_reminders SET status=?,message_id=? WHERE submission_id=? AND status='sending'")
        .bind(status, id, job.submission_id).run();
    };
    // A timeout after sending can mean the provider accepted the message. Never replay a claim.
    const claim = await db.prepare(`UPDATE qa_sms_reminders SET status='sending',claimed_at=?
      WHERE submission_id=? AND status='pending' AND EXISTS (
        SELECT 1 FROM qa_intake_details WHERE submission_id=? AND sms_consent=1 AND sms_consent_text=?)
      RETURNING submission_id`).bind(now.toISOString(), job.submission_id, job.submission_id, qaSmsConsentText).first();
    if (!claim) continue;
    try {
      if (!session || now < reminderDueAt(session) || now >= sessionStart(session) ||
          !/^\+1[2-9]\d{2}[2-9]\d{6}$/.test(job.phone) || job.phone === sender ||
          await optedOut(line.key, job.phone)) {
        await finish("skipped");
        result.skipped++;
        continue;
      }
      const content = `Cookie Paradise Travel: ${qaTrips[session.trip].shortTitle} Q&A today at ${session.startHour - 12} PM ET. Join ${session.meetUrl} Reply STOP to opt out.`;
      const res = await fetch(endpoint + "/messages", {
        method: "POST", headers: headers(line.key), redirect: "manual", signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ from: line.id, to: [job.phone], content }),
      });
      const message = res.status === 202 ? await res.json() as { data?: { id?: string; status?: string } } : undefined;
      if (!message?.data?.id || message.data.status === "failed") throw new Error("Text not accepted");
      await finish("accepted", message.data.id);
      result.accepted++;
    } catch {
      await finish("review");
      result.failed++;
    }
  }
  return result;
}
