CREATE TABLE IF NOT EXISTS qa_intake_details (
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
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS qa_intake_details_reminder_idx ON qa_intake_details(reminder_status, reminder_due_at);
