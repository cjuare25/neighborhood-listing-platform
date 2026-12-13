import { sampleSponsors } from "@/data/sponsors";
import { getChaosDatabase } from "@/lib/chaos/database";
import { sponsorsResponseSchema } from "@/lib/contracts/catalog";
import { checkApiOrigin } from "@/lib/security/cors";
import { enforcePublicRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface SponsorRow {
  id: number;
  name: string;
  tier: string;
  destination_url: string;
  banner_url: string;
  banner_alt: string;
  status: string;
}

export async function GET(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  if (response) return response;

  const limited = await enforcePublicRateLimit(request, headers);
  if (limited) return limited;

  if (new URL(request.url).searchParams.size > 0) {
    return Response.json(
      { error: "Sponsor query parameters are not supported." },
      { status: 400, headers },
    );
  }

  try {
    if (process.env.CHAOS_DATABASE_ENABLED !== "true") {
      return Response.json(
        sponsorsResponseSchema.parse({ sponsors: sampleSponsors }),
        { headers },
      );
    }

    const result = await getChaosDatabase().query<SponsorRow>(`
      SELECT id, name, tier, destination_url, banner_url, banner_alt, status
      FROM sponsors
      WHERE status = 'APPROVED'
      ORDER BY
        CASE tier WHEN 'PLATINUM' THEN 3 WHEN 'GOLD' THEN 2 ELSE 1 END DESC,
        id
      LIMIT 1
    `);

    const payload = sponsorsResponseSchema.parse({
      sponsors: result.rows.map((row) => ({
        id: row.id,
        name: row.name,
        tier: row.tier,
        destinationUrl: row.destination_url,
        bannerUrl: row.banner_url,
        bannerAlt: row.banner_alt,
        status: row.status,
      })),
    });

    return Response.json(payload, { headers });
  } catch {
    console.error("catalog.sponsors_unavailable");
    return Response.json(
      { error: "Neighborhood partners are temporarily unavailable." },
      { status: 503, headers },
    );
  }
}

export function OPTIONS(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  return response ?? new Response(null, { status: 204, headers });
}
