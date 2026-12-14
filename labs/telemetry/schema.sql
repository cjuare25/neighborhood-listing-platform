-- Isolated Docker audit schema; not a hosted Supabase migration.
-- No production tracking or real business measurements are implied.
BEGIN;

DO $$
BEGIN
  IF current_database() <> 'neighborhood_chaos'
     OR current_user <> 'security_owner' THEN
    RAISE EXCEPTION 'Requires the isolated database and its owner.';
  END IF;
END $$;

CREATE TABLE public.ad_impressions (
  id UUID PRIMARY KEY,
  sponsor_id INTEGER NOT NULL REFERENCES public.sponsors(id),
  property_id INTEGER NOT NULL REFERENCES public.properties(id),
  neighborhood_key TEXT NOT NULL
    CHECK (char_length(neighborhood_key) BETWEEN 1 AND 100),
  session_id UUID NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_test BOOLEAN NOT NULL DEFAULT false,
  is_bot BOOLEAN NOT NULL DEFAULT false,
  analytics_allowed BOOLEAN NOT NULL,
  CHECK (occurred_at <= received_at)
);

CREATE TABLE public.analytics_events (
  id UUID PRIMARY KEY,
  event_name TEXT NOT NULL CHECK (event_name = 'ad_clicked'),
  impression_id UUID NOT NULL REFERENCES public.ad_impressions(id),
  occurred_at TIMESTAMPTZ NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_test BOOLEAN NOT NULL DEFAULT false,
  is_bot BOOLEAN NOT NULL DEFAULT false,
  analytics_allowed BOOLEAN NOT NULL,
  CHECK (occurred_at <= received_at)
);

CREATE INDEX ad_impressions_sponsor_time_idx
  ON public.ad_impressions (sponsor_id, occurred_at);

CREATE INDEX analytics_events_impression_time_idx
  ON public.analytics_events (impression_id, occurred_at);

REVOKE ALL ON public.ad_impressions, public.analytics_events FROM PUBLIC;

-- The existing application account remains read-only.
GRANT SELECT ON public.ad_impressions, public.analytics_events
  TO security_reader;

COMMENT ON COLUMN public.ad_impressions.id IS
  'Producer-generated impression identity; retries must reuse this ID.';
COMMENT ON COLUMN public.analytics_events.id IS
  'Producer-generated event identity; retries must reuse this ID.';
COMMENT ON COLUMN public.ad_impressions.neighborhood_key IS
  'Configured reporting area captured at impression time; not inferred from IP.';
COMMENT ON COLUMN public.ad_impressions.session_id IS
  'Random pseudonymous session ID; not a caller identity or raw IP.';

COMMIT;
