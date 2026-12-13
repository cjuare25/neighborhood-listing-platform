DO $$
BEGIN
  IF current_database() <> 'neighborhood_chaos' THEN
    RAISE EXCEPTION 'This script requires the isolated application database.';
  END IF;
END $$;

-- Shared search configuration, not personal search history.
CREATE TABLE IF NOT EXISTS filters (
  id TEXT PRIMARY KEY CHECK (id = 'catalog'),
  cities JSONB NOT NULL CHECK (jsonb_typeof(cities) = 'array'),
  min_bedrooms JSONB NOT NULL CHECK (jsonb_typeof(min_bedrooms) = 'array'),
  property_types JSONB NOT NULL CHECK (jsonb_typeof(property_types) = 'array')
);

INSERT INTO filters (id, cities, min_bedrooms, property_types)
VALUES (
  'catalog',
  '["Long Beach, CA", "Los Angeles, CA", "Pasadena, CA"]',
  '[0, 1, 2, 3, 4]',
  '["all", "single-family", "condo", "townhouse"]'
) ON CONFLICT (id) DO NOTHING;

GRANT SELECT ON public.filters TO security_reader;
