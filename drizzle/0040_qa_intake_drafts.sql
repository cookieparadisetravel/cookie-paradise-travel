CREATE TABLE IF NOT EXISTS qa_intake_drafts (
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
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS qa_drafts_updated_idx ON qa_intake_drafts(updated_at);
