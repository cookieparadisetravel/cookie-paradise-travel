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

// Pin the business line and verify that the actual Worker key can access it.
// Cache only the inbox ID and result for this isolate, never API responses or credentials.
let cached: { until: number; id: string | null } | undefined;
async function getSender(): Promise<Sender | null> {
  const config = env as typeof env & { QA_QUO_SMS_ENABLED?: string; QUO_API_KEY?: string };
  const key = config.QUO_API_KEY?.trim();
  if (!key || config.QA_QUO_SMS_ENABLED !== "true" || env.SQUARE_ENV !== "production" ||
      env.INQUIRY_REMINDERS_ENABLED !== "true" || !env.DB) return null;
  if (cached && cached.until > Date.now()) return cached.id ? { key, id: cached.id } : null;
  try {
    const res = await fetch(endpoint + "/phone-numbers?include=restrictions", {
      headers: headers(key), signal: AbortSignal.timeout(4000), redirect: "error",
    });
    const body = res.ok ? await res.json() as { data: Line[] } : undefined;
    const line = body?.data.find(n => n.phoneNumber === sender && n.id.startsWith("PN") &&
      n.restrictions?.messaging?.US === "unrestricted");
    cached = { until: Date.now() + (line ? 300000 : 30000), id: line?.id ?? null };
    return line ? { key, id: line.id } : null;
  } catch {
    cached = { until: Date.now() + 30000, id: null };
    return null;
  }
}

export async function qaTextingReady() {
  return Boolean(await getSender());
}

async function optedOut(key: string, to: string) {
  const url = new URL(endpoint + "/opt-outs");
  url.searchParams.set("phoneNumber", to);
  const res = await fetch(url, { headers: headers(key), signal: AbortSignal.timeout(4000), redirect: "error" });
  if (!res.ok) throw new Error("Cannot check text preferences");
  const body = await res.json() as { data: { phoneNumber: string; optedOut: boolean }[] };
  const match = body.data.find(x => x.phoneNumber === to);
  if (typeof match?.optedOut !== "boolean") throw new Error("Unknown text preference");
  return match.optedOut;
}

type Job = { submission_id: string; phone: string; session_date: string; trip: string; session_meet_url: string };
export async function sendDueQaTexts(now = new Date()) {
  const result = { accepted: 0, skipped: 0, failed: 0 };
  const line = await getSender();
  if (!line) return result;
  await ensureQaIntakeStorage();
  const db = env.DB!;
  // Each recipient needs a preference lookup and possibly a message. Keep the
  // sequential requests below Quo's per-key rate without retrying uncertain sends.
  let checked = false;
  const checkPreference = async (phone: string) => {
    if (checked) await new Promise<void>(resolve => setTimeout(resolve, 300));
    checked = true;
    return optedOut(line.key, phone);
  };
  // The next hourly tick is already at session start. Drain due batches here.
  while (true) {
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
            await checkPreference(job.phone)) {
          await finish("skipped");
          result.skipped++;
          continue;
        }
        const content = `Cookie Paradise Travel: ${qaTrips[session.trip].shortTitle} Q&A today at ${session.startHour - 12} PM ET. Join ${session.meetUrl} Reply STOP to opt out.`;
        const res = await fetch(endpoint + "/messages", {
          method: "POST", headers: headers(line.key), redirect: "error", signal: AbortSignal.timeout(8000),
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
    if (results.length < 25) break;
  }
  return result;
}
