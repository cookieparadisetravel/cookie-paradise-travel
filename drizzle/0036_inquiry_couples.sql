CREATE TABLE IF NOT EXISTS inquiry_couples (
    primary_guide_id text PRIMARY KEY NOT NULL REFERENCES trip_guide_leads(id) ON DELETE cascade,
    partner_guide_id text NOT NULL UNIQUE REFERENCES trip_guide_leads(id) ON DELETE cascade,
    created_by text NOT NULL, created_at text NOT NULL,
    CHECK (primary_guide_id != partner_guide_id)
  );
