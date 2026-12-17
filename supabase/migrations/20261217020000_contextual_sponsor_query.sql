BEGIN;

CREATE FUNCTION public.lab6_sponsor_context(
  p_property_id UUID,
  p_placement TEXT,
  p_at TIMESTAMPTZ
)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
WITH page_context AS (
  SELECT
    property.id AS property_id,
    area.zip_code,
    area.geography_mode
  FROM public.properties AS property
  JOIN public.contextual_property_areas AS area
    ON area.property_id = property.id
  WHERE property.id = p_property_id
    AND property.status = 'approved'
    AND p_placement IN ('property_detail', 'results_banner')
    AND p_at IS NOT NULL
),
eligible AS (
  SELECT campaign.*, sponsor.name
  FROM public.contextual_sponsor_campaigns AS campaign
  JOIN public.sponsors AS sponsor
    ON sponsor.id = campaign.sponsor_id
  CROSS JOIN page_context AS context
  WHERE campaign.approval_status = 'APPROVED'
    AND campaign.active = true
    AND sponsor.active_status = true
    AND campaign.placement = p_placement
    AND campaign.starts_at <= p_at
    AND p_at < campaign.ends_at
    AND (
      campaign.primary_zip = context.zip_code
      OR EXISTS (
        SELECT 1
        FROM public.contextual_campaign_zip_scopes AS scope
        WHERE scope.campaign_id = campaign.id
          AND scope.zip_code = context.zip_code
          AND scope.distance_miles <= campaign.radius_miles
          AND (
            scope.source = 'approved_reference'
            OR context.geography_mode = 'synthetic_demo'
          )
      )
    )
)
SELECT jsonb_build_object(
  'propertyId', context.property_id,
  'zipCode', context.zip_code,
  'geographyMode', context.geography_mode,
  'candidates', COALESCE((
    SELECT jsonb_agg(
      jsonb_build_object(
        'campaignId', campaign.id,
        'sponsorId', campaign.sponsor_id,
        'name', campaign.name,
        'approvalStatus', campaign.approval_status,
        'sponsorActive', true,
        'campaignActive', campaign.active,
        'placement', campaign.placement,
        'startsAt', to_char(
          campaign.starts_at AT TIME ZONE 'UTC',
          'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
        ),
        'endsAt', to_char(
          campaign.ends_at AT TIME ZONE 'UTC',
          'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
        ),
        'primaryZip', campaign.primary_zip,
        'radiusMiles', campaign.radius_miles,
        'priority', campaign.priority,
        'approvedHost', campaign.approved_host,
        'destinationUrl', campaign.destination_url,
        'nearby', COALESCE((
          SELECT jsonb_agg(
            jsonb_build_object(
              'zipCode', scope.zip_code,
              'distanceMiles', scope.distance_miles,
              'source', scope.source
            ) ORDER BY scope.zip_code
          )
          FROM public.contextual_campaign_zip_scopes AS scope
          WHERE scope.campaign_id = campaign.id
            AND scope.zip_code = context.zip_code
            AND (
              scope.source = 'approved_reference'
              OR context.geography_mode = 'synthetic_demo'
            )
        ), '[]'::jsonb)
      ) ORDER BY campaign.id
    )
    FROM eligible AS campaign
  ), '[]'::jsonb)
)
FROM page_context AS context;
$function$;

REVOKE ALL ON FUNCTION public.lab6_sponsor_context(
  UUID, TEXT, TIMESTAMPTZ
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.lab6_sponsor_context(
  UUID, TEXT, TIMESTAMPTZ
) TO service_role;

COMMIT;
