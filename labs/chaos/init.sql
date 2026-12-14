-- Fictional demonstration listings for isolated resilience drills.
-- This schema is independent of the hosted Supabase schema.
-- Credentials in the Compose file are for this local lab only.

CREATE TABLE properties (
  id INTEGER PRIMARY KEY,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
  bedrooms INTEGER NOT NULL CHECK (bedrooms >= 0),
  bathrooms NUMERIC(3, 1) NOT NULL CHECK (bathrooms >= 0),
  image_url TEXT NOT NULL,
  image_alt TEXT NOT NULL
);

INSERT INTO properties (
  id, address, city, price, bedrooms, bathrooms, image_url, image_alt
) VALUES
  (
    1, '125 Maple Street', 'Los Angeles, CA', 725000, 3, 2,
    '/assets/property-listing.jpg',
    'Illustrative single-story house with an orange tile roof.'
  ),
  (
    2, '240 Oak Avenue', 'Pasadena, CA', 650000, 2, 1,
    '/assets/property-listing.jpg',
    'Illustrative single-story house with an orange tile roof.'
  ),
  (
    3, '380 Cedar Lane', 'Long Beach, CA', 890000, 4, 3,
    '/assets/property-listing.jpg',
    'Illustrative single-story house with an orange tile roof.'
  );
