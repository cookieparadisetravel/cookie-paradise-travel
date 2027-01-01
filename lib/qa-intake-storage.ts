import { env } from "cloudflare:workers";
import { ensureTripGuideStorage } from "./trip-guide-storage";

export const qaIntakeStorageStatements = [
  `CREATE TABLE IF NOT EXISTS qa_intake_drafts (
    submission_id text PRIMARY KEY NOT NULL,
    key_hash text NOT NULL,
    revision integer NOT NULL,
    full_name text NOT NULL CHECK(length(trim(full_name)) > 0),
    email text NOT NULL CHECK(length(trim(email)) > 0),
    phone text NOT NULL DEFAULT '',
    trip text NOT NULL DEFAULT '',
    interests text NOT NULL DEFAULT '',
    timing text NOT NULL DEFAULT '',
    party_size text NOT NULL DEFAULT '',
    question text NOT NULL DEFAULT '',
    page_path text NOT NULL DEFAULT '',
    session_date text NOT NULL DEFAULT '',
    updated_at text NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS qa_drafts_updated_idx ON qa_intake_drafts(updated_at)`,

  `CREATE TABLE IF NOT EXISTS qa_intake_details (
    submission_id text PRIMARY KEY NOT NULL REFERENCES trip_guide_submissions(id) ON DELETE cascade,
    page_path text NOT NULL DEFAULT '',
    trip text NOT NULL DEFAULT '',
    session_date text NOT NULL DEFAULT '',
    session_meet_url text NOT NULL DEFAULT '',
    interests text NOT NULL DEFAULT '',
    timing text NOT NULL DEFAULT 'not_sure',
    party_size text NOT NULL DEFAULT '',
    question text NOT NULL DEFAULT '',
    sms_consent integer NOT NULL DEFAULT 0,
    sms_consent_text text NOT NULL DEFAULT '',
    sms_consent_at text,
    newsletter_consent integer NOT NULL DEFAULT 0,
    newsletter_consent_text text NOT NULL DEFAULT '',
    newsletter_consent_at text,
    reminder_due_at text,
    reminder_status text NOT NULL DEFAULT 'pending',
    reminder_claimed_at text,
    reminder_sent_at text,
    reminder_message_id text,
    confirmation_email_status text NOT NULL DEFAULT 'pending'
  )`,
  `CREATE INDEX IF NOT EXISTS qa_intake_details_reminder_idx ON qa_intake_details(reminder_status, reminder_due_at)`,
  `CREATE TABLE IF NOT EXISTS qa_sms_reminders (
    submission_id text PRIMARY KEY NOT NULL REFERENCES qa_intake_details(submission_id) ON DELETE cascade,
    phone text NOT NULL,
    session_date text NOT NULL,
    due_at text NOT NULL,
    status text NOT NULL DEFAULT 'pending',
    claimed_at text,
    message_id text,
    UNIQUE(phone,session_date)
  )`,
  `CREATE INDEX IF NOT EXISTS qa_sms_due_idx ON qa_sms_reminders(status,due_at)`,
];

let initialized: Promise<void> | undefined;
export async function ensureQaIntakeStorage() {
  if (!initialized) initialized = (async () => {
    await ensureTripGuideStorage();
    if (!env.DB) throw new Error("Lead storage is unavailable.");
    await env.DB.batch(qaIntakeStorageStatements.map(statement => env.DB!.prepare(statement)));
  })();
  try { await initialized; } catch (error) { initialized = undefined; throw error; }
}
