CREATE TABLE IF NOT EXISTS inquiry_interest_levels (
    sales_id text PRIMARY KEY NOT NULL REFERENCES inquiry_sales(id) ON DELETE CASCADE,
    level text NOT NULL DEFAULT 'Unknown' CHECK (level IN ('High','Ambivalent','Unknown'))
  );
