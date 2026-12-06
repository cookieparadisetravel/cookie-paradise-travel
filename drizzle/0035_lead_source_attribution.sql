CREATE TABLE IF NOT EXISTS inquiry_lead_sources (
  sales_id text PRIMARY KEY NOT NULL REFERENCES inquiry_sales(id) ON DELETE cascade,
  source text NOT NULL, updated_by text NOT NULL, updated_at text NOT NULL
);
