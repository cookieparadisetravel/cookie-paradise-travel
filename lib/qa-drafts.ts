import { env } from "cloudflare:workers";
import { z } from "zod";
import { isValidOptionalPhone, qaIntakeTrips, qaInterestOptions, qaPartySizes } from "./qa-intake";
import { ensureQaIntakeStorage } from "./qa-intake-storage";

// No consent flags, tracking identifiers or notification fields on drafts.
export const qaDraftSchema = z.object({
  submissionId: z.string().uuid(),
  writeKey: z.string().uuid(),
  revision: z.number().int().positive().max(1_000_000),
  fullName: z.string().trim().min(1).max(121).refine(name => !/[\r\n]/.test(name)),
  email: z.string().trim().toLowerCase().email().max(180),
  phone: z.string().trim().max(40).default("").transform(phone => isValidOptionalPhone(phone) ? phone : ""),
  trip: z.union([z.enum(qaIntakeTrips), z.literal("")]).default(""),
  interests: z.array(z.enum(qaInterestOptions)).max(6).default([]),
  timing: z.string().regex(/^(?:not_sure|2027|2028|later|\d{4}-\d{2}-\d{2})?$/).default(""),
  partySize: z.union([z.enum(qaPartySizes), z.literal("")]).default(""),
  question: z.string().trim().max(1000).default(""),
  pagePath: z.string().max(120).regex(/^\/[a-zA-Z0-9_/-]*$/).default("/"),
  sessionDate: z.string().regex(/^(?:\d{4}-\d{2}-\d{2})?$/).default(""),
  website: z.string().max(500).default(""),
  turnstileToken: z.string().min(1).max(2048).optional(),
}).strict();

const cutoff = () => new Date(Date.now() - 30 * 86400_000).toISOString();

export async function saveQaDraft(input: z.infer<typeof qaDraftSchema>, verifiedCreation: boolean) {
  if (env.SQUARE_ENV !== "production") throw new Error("Draft storage is unavailable.");
  await ensureQaIntakeStorage();
  const db = env.DB!;
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input.writeKey));
  const keyHash = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
  // First write needs Turnstile. Only this page's random key can update the
  // same row. A slow keepalive request cannot undo a final submission.
  const result = await db.batch([
    db.prepare("DELETE FROM qa_intake_drafts WHERE updated_at < ?").bind(cutoff()),
    db.prepare(`INSERT INTO qa_intake_drafts
      (submission_id,key_hash,revision,full_name,email,phone,trip,interests,timing,party_size,question,page_path,session_date,updated_at)
      SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?
      WHERE (?=1 OR EXISTS (SELECT 1 FROM qa_intake_drafts WHERE submission_id=? AND key_hash=?))
        AND NOT EXISTS (SELECT 1 FROM qa_intake_details WHERE submission_id=?)
      ON CONFLICT(submission_id) DO UPDATE SET
        revision=excluded.revision,full_name=excluded.full_name,email=excluded.email,phone=excluded.phone,
        trip=excluded.trip,interests=excluded.interests,timing=excluded.timing,party_size=excluded.party_size,
        question=excluded.question,page_path=excluded.page_path,session_date=excluded.session_date,updated_at=excluded.updated_at
      WHERE key_hash=excluded.key_hash AND revision < excluded.revision
      RETURNING revision`).bind(input.submissionId, keyHash, input.revision, input.fullName, input.email,
        input.phone, input.trip, input.interests.join(", "), input.timing, input.partySize, input.question,
        input.pagePath, input.sessionDate, new Date().toISOString(), verifiedCreation ? 1 : 0,
        input.submissionId, keyHash, input.submissionId),
  ]);
  return Boolean(result[1].results?.length);
}

export type QaDraftRow = {
  full_name: string; email: string; phone: string; trip: string; interests: string;
  timing: string; party_size: string; question: string; session_date: string; page_path: string; updated_at: string;
};

// Owner dashboard only. These are never read by the lead queue, reminders or marketing jobs.
export async function listQaDrafts() {
  await ensureQaIntakeStorage();
  const db = env.DB!;
  const since = cutoff();
  await db.prepare("DELETE FROM qa_intake_drafts WHERE updated_at < ?").bind(since).run();
  const { results } = await db.prepare(`SELECT full_name,email,phone,trip,interests,timing,party_size,question,session_date,page_path,updated_at
    FROM (SELECT d.*, ROW_NUMBER() OVER (PARTITION BY d.email ORDER BY d.updated_at DESC) AS rank
      FROM qa_intake_drafts d WHERE d.updated_at>=?
        AND NOT EXISTS (SELECT 1 FROM trip_guide_leads l JOIN trip_guide_submissions s ON s.lead_id=l.id
          JOIN qa_intake_details q ON q.submission_id=s.id WHERE l.email=d.email AND s.created_at>=d.updated_at))
    WHERE rank=1 ORDER BY updated_at DESC`).bind(since).all<QaDraftRow>();
  return results;
}
