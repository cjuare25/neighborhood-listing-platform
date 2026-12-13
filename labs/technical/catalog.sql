-- Fictional sponsor data for the isolated application database.
DO $$
BEGIN
  IF current_database() <> 'neighborhood_chaos' THEN
    RAISE EXCEPTION 'This script requires the isolated application database.';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS sponsors (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('SILVER', 'GOLD', 'PLATINUM')),
  destination_url TEXT NOT NULL,
  banner_url TEXT NOT NULL,
  banner_alt TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED'))
);

INSERT INTO sponsors (
  id, name, tier, destination_url, banner_url, banner_alt, status
) VALUES (
  1,
  'Down to Earth Coffee',
  'GOLD',
  'https://example.com/down-to-earth-coffee',
  '/assets/business-partner.jpg',
  'Down to Earth Coffee storefront with large windows and outdoor seating.',
  'APPROVED'
) ON CONFLICT (id) DO NOTHING;

GRANT SELECT ON public.sponsors TO security_reader;
