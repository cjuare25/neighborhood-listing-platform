BEGIN;

CREATE FUNCTION public.lab6_record_sponsor_event(
  p_receipt_id UUID,
  p_event_type TEXT,
  p_campaign_id UUID,
  p_sponsor_id UUID,
  p_placement TEXT,
  p_zip_code TEXT,
  p_geography_mode TEXT,
  p_geography_source TEXT,
  p_match_kind TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  inserted_rows INTEGER;
BEGIN
  INSERT INTO public.contextual_sponsor_events (
    receipt_id, event_type, campaign_id, sponsor_id, placement,
    zip_code, geography_mode, geography_source, match_kind
  )
  VALUES (
    p_receipt_id, p_event_type, p_campaign_id, p_sponsor_id, p_placement,
    p_zip_code, p_geography_mode, p_geography_source, p_match_kind
  )
  ON CONFLICT (receipt_id, event_type) DO NOTHING;

  GET DIAGNOSTICS inserted_rows = ROW_COUNT;
  RETURN inserted_rows = 1;
END;
$function$;

REVOKE ALL ON FUNCTION public.lab6_record_sponsor_event(
  UUID, TEXT, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.lab6_record_sponsor_event(
  UUID, TEXT, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT
) TO service_role;

COMMIT;
