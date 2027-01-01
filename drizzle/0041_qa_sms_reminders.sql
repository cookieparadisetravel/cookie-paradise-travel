CREATE TABLE IF NOT EXISTS qa_sms_reminders (
  submission_id text PRIMARY KEY NOT NULL REFERENCES qa_intake_details(submission_id) ON DELETE cascade,
  phone text NOT NULL,
  session_date text NOT NULL,
  due_at text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  claimed_at text,
  message_id text,
  UNIQUE(phone,session_date)
);
CREATE INDEX IF NOT EXISTS qa_sms_due_idx ON qa_sms_reminders(status,due_at);
