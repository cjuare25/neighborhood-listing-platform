export const sponsorCtrSql = `
WITH eligible_impressions AS (
  SELECT i.id, i.neighborhood_key, i.occurred_at
  FROM public.ad_impressions AS i
  WHERE i.sponsor_id = $3::integer
    AND i.occurred_at >= $1::timestamptz
    AND i.occurred_at < $2::timestamptz
    AND i.is_test = false
    AND i.is_bot = false
    AND i.analytics_allowed = true
),
classified_impressions AS (
  SELECT i.id, i.neighborhood_key,
    EXISTS (
      SELECT 1
      FROM public.analytics_events AS e
      WHERE e.impression_id = i.id
        AND e.event_name = 'ad_clicked'
        AND e.occurred_at >= i.occurred_at
        AND e.occurred_at >= $1::timestamptz
        AND e.occurred_at < $2::timestamptz
        AND e.is_test = false
        AND e.is_bot = false
        AND e.analytics_allowed = true
    ) AS clicked
  FROM eligible_impressions AS i
)
SELECT neighborhood_key,
  COUNT(DISTINCT id)::integer AS impressions,
  (COUNT(DISTINCT id) FILTER (WHERE clicked))::integer
    AS clicked_impressions,
  ROUND(
    100.0 * COUNT(DISTINCT id) FILTER (WHERE clicked)
    / NULLIF(COUNT(DISTINCT id), 0),
    2
  )::text AS ctr_percent
FROM classified_impressions
GROUP BY neighborhood_key
ORDER BY neighborhood_key
`;

export function parseAnalyticsQuery(params: URLSearchParams) {
  const allowed = new Set(["start", "end", "sponsorId"]);

  for (const key of params.keys()) {
    if (!allowed.has(key) || params.getAll(key).length !== 1) {
      throw new Error("Unknown or repeated parameter.");
    }
  }

  function midnight(name: string) {
    const value = params.get(name) ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new Error("UTC dates must use YYYY-MM-DD.");
    }
    const date = new Date(value + "T00:00:00.000Z");
    if (!Number.isFinite(date.getTime())
      || date.toISOString().slice(0, 10) !== value) {
      throw new Error("Invalid calendar date.");
    }
    return date;
  }

  const start = midnight("start");
  const end = midnight("end");
  const duration = end.getTime() - start.getTime();

  if (duration <= 0 || duration > 31 * 86_400_000
    || end.getTime() > Date.now()) {
    throw new Error("Use a past reporting window of 1 to 31 days.");
  }

  const rawId = params.get("sponsorId") ?? "";
  if (!/^[1-9][0-9]*$/.test(rawId)) {
    throw new Error("Invalid sponsor ID.");
  }
  const sponsorId = Number(rawId);
  if (!Number.isSafeInteger(sponsorId) || sponsorId > 2_147_483_647) {
    throw new Error("Invalid sponsor ID.");
  }

  return {
    start: start.toISOString(),
    end: end.toISOString(),
    sponsorId,
  };
}
