-- Phone-only manual leads use an empty email; real email addresses remain unique.
DROP INDEX IF EXISTS trip_guide_leads_email_unique;
CREATE UNIQUE INDEX trip_guide_leads_email_unique ON trip_guide_leads(email) WHERE email <> '';
