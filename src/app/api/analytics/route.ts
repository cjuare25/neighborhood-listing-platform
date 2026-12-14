import { createHash, timingSafeEqual } from "node:crypto";
import { getChaosDatabase } from "@/lib/chaos/database";
import {
  parseAnalyticsQuery,
  sponsorCtrSql,
} from "@/lib/analytics/sponsor-ctr";
import { checkApiOrigin } from "@/lib/security/cors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CtrRow {
  neighborhood_key: string;
  impressions: number;
  clicked_impressions: number;
  ctr_percent: string | null;
}

export async function GET(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  headers.set("Cache-Control", "private, no-store");
  headers.append("Vary", "Authorization");
  if (response) return response;

  const expected = process.env.ANALYTICS_AUDIT_TOKEN ?? "";

  if (
    process.env.CHAOS_DATABASE_ENABLED !== "true"
    || process.env.SECURITY_HARDENING_ENABLED !== "true"
    || !/^[a-f0-9]{64}$/.test(expected)
  ) {
    return Response.json(
      { error: "Analytics audit configuration is unavailable." },
      { status: 503, headers },
    );
  }

  const supplied = request.headers.get("authorization") ?? "";
  const digest = (value: string) =>
    createHash("sha256").update(value).digest();

  if (!timingSafeEqual(
    digest(supplied),
    digest("Bearer " + expected),
  )) {
    headers.set("WWW-Authenticate", "Bearer");
    return Response.json(
      { error: "Analytics administrator authorization is required." },
      { status: 401, headers },
    );
  }

  let filters;
  try {
    filters = parseAnalyticsQuery(new URL(request.url).searchParams);
  } catch {
    return Response.json(
      {
        error: "Invalid analytics parameters.",
        details: "Provide start/end as UTC YYYY-MM-DD dates, a positive sponsorId, and a past window of 1 to 31 days. Unknown and repeated parameters are rejected.",
      },
      { status: 400, headers },
    );
  }

  try {
    const result = await getChaosDatabase().query<CtrRow>(
      sponsorCtrSql,
      [filters.start, filters.end, filters.sponsorId],
    );

    return Response.json(
      {
        metric: "sponsor_clicked_impression_rate",
        data_scope: "isolated_audit_database",
        access_scope: "audit_administrator",
        window: {
          start_inclusive: filters.start,
          end_exclusive: filters.end,
          timezone: "UTC",
        },
        sponsor_id: filters.sponsorId,
        neighborhoods: result.rows,
        empty_result_means: "No eligible impressions; CTR is undefined.",
      },
      { headers },
    );
  } catch {
    console.error("analytics.sponsor_ctr_unavailable");
    return Response.json(
      { error: "Analytics are temporarily unavailable." },
      { status: 503, headers },
    );
  }
}

export function OPTIONS(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  return response ?? new Response(null, { status: 204, headers });
}
