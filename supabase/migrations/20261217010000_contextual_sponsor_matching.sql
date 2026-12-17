-- Lab 6: contextual geography and administrator-managed campaigns.
BEGIN;

CREATE TABLE public.contextual_property_areas (
  property_id UUID PRIMARY KEY
    REFERENCES public.properties(id) ON DELETE CASCADE,
  zip_code TEXT NOT NULL CHECK (zip_code ~ '^[0-9]{5}$'),
  geography_mode TEXT NOT NULL
    CHECK (geography_mode IN ('reference', 'synthetic_demo'))
);

CREATE TABLE public.contextual_sponsor_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sponsor_id UUID NOT NULL
    REFERENCES public.sponsors(id) ON DELETE RESTRICT,
  approval_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  active BOOLEAN NOT NULL DEFAULT false,
  placement TEXT NOT NULL
    CHECK (placement IN ('property_detail', 'results_banner')),
  starts_at TIMESTAMPTZ(3) NOT NULL,
  ends_at TIMESTAMPTZ(3) NOT NULL,
  primary_zip TEXT NOT NULL CHECK (primary_zip ~ '^[0-9]{5}$'),
  radius_miles NUMERIC(6,3) NOT NULL DEFAULT 0
    CHECK (radius_miles BETWEEN 0 AND 100),
  priority INTEGER NOT NULL DEFAULT 0
    CHECK (priority BETWEEN 0 AND 100),
  approved_host TEXT NOT NULL
    CHECK (
      char_length(approved_host) BETWEEN 1 AND 253
      AND approved_host = lower(btrim(approved_host))
      AND approved_host !~ '[[:space:][:cntrl:]]'
    ),
  destination_url TEXT NOT NULL
    CHECK (
      char_length(destination_url) BETWEEN 1 AND 2048
      AND destination_url ~ '^https://'
      AND destination_url !~ '[[:space:][:cntrl:]]'
    ),
  internal_notes TEXT NOT NULL DEFAULT ''
    CHECK (char_length(internal_notes) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (starts_at < ends_at),
  UNIQUE (id, sponsor_id)
);

CREATE TABLE public.contextual_campaign_zip_scopes (
  campaign_id UUID NOT NULL
    REFERENCES public.contextual_sponsor_campaigns(id)
    ON DELETE CASCADE,
  zip_code TEXT NOT NULL CHECK (zip_code ~ '^[0-9]{5}$'),
  distance_miles NUMERIC(7,3) NOT NULL
    CHECK (distance_miles > 0 AND distance_miles <= 1000),
  source TEXT NOT NULL
    CHECK (source IN ('approved_reference', 'synthetic_fixture')),
  PRIMARY KEY (campaign_id, zip_code)
);

-- One receipt represents one placement, not a person or session.
CREATE TABLE public.contextual_sponsor_events (
  receipt_id UUID NOT NULL,
  event_type TEXT NOT NULL
    CHECK (event_type IN ('impression', 'click')),
  campaign_id UUID NOT NULL,
  sponsor_id UUID NOT NULL,
  placement TEXT NOT NULL
    CHECK (placement IN ('property_detail', 'results_banner')),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  zip_code TEXT NOT NULL CHECK (zip_code ~ '^[0-9]{5}$'),
  geography_mode TEXT NOT NULL
    CHECK (geography_mode IN ('reference', 'synthetic_demo')),
  geography_source TEXT NOT NULL
    CHECK (
      geography_source IN (
        'exact_zip', 'approved_reference', 'synthetic_fixture'
      )
    ),
  match_kind TEXT NOT NULL CHECK (match_kind IN ('exact_zip', 'nearby')),
  PRIMARY KEY (receipt_id, event_type),
  FOREIGN KEY (campaign_id, sponsor_id)
    REFERENCES public.contextual_sponsor_campaigns(id, sponsor_id)
    ON DELETE RESTRICT,
  CHECK (
    (match_kind = 'exact_zip' AND geography_source = 'exact_zip')
    OR
    (
      match_kind = 'nearby'
      AND geography_source IN ('approved_reference', 'synthetic_fixture')
    )
  ),
  CHECK (
    geography_source <> 'synthetic_fixture'
    OR geography_mode = 'synthetic_demo'
  )
);

ALTER TABLE public.contextual_property_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contextual_sponsor_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contextual_campaign_zip_scopes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contextual_sponsor_events ENABLE ROW LEVEL SECURITY;

-- No direct client policies: anonymous and authenticated access is denied.
REVOKE ALL ON TABLE
  public.contextual_property_areas,
  public.contextual_sponsor_campaigns,
  public.contextual_campaign_zip_scopes,
  public.contextual_sponsor_events
FROM PUBLIC, anon, authenticated;

-- Trusted server code reads campaign configuration.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.contextual_property_areas,
  public.contextual_sponsor_campaigns,
  public.contextual_campaign_zip_scopes
TO service_role;

-- Events are inserted by trusted server code; deletion permits retention cleanup.
REVOKE ALL ON TABLE public.contextual_sponsor_events FROM service_role;
GRANT SELECT, INSERT, DELETE ON TABLE
  public.contextual_sponsor_events
TO service_role;

COMMIT;
