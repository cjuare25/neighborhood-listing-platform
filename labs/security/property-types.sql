-- Only for the isolated fictional-listings database.
DO $$
BEGIN
  IF current_database() <> 'neighborhood_chaos' THEN
    RAISE EXCEPTION 'This script requires the isolated chaos database.';
  END IF;
END $$;

ALTER TABLE properties
  ADD COLUMN IF NOT EXISTS property_type TEXT NOT NULL
  DEFAULT 'single-family'
  CHECK (property_type IN ('single-family', 'condo', 'townhouse'));
