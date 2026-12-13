import { sampleFilterOptions } from "@/data/filters";
import { getChaosDatabase } from "@/lib/chaos/database";
import { filtersResponseSchema } from "@/lib/contracts/catalog";
import { checkApiOrigin } from "@/lib/security/cors";
import { enforcePublicRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  if (response) return response;

  const limited = await enforcePublicRateLimit(request, headers);
  if (limited) return limited;

  if (new URL(request.url).searchParams.size > 0) {
    return Response.json(
      { error: "Filter-option query parameters are not supported." },
      { status: 400, headers },
    );
  }

  try {
    if (process.env.CHAOS_DATABASE_ENABLED !== "true") {
      return Response.json(
        filtersResponseSchema.parse({ filters: sampleFilterOptions }),
        { headers },
      );
    }

    const result = await getChaosDatabase().query<{
      cities: unknown;
      min_bedrooms: unknown;
      property_types: unknown;
    }>(`
      SELECT cities, min_bedrooms, property_types
      FROM filters
      WHERE id = 'catalog'
      LIMIT 1
    `);

    const row = result.rows[0];
    if (!row) throw new Error("Search configuration is unavailable.");

    return Response.json(filtersResponseSchema.parse({
      filters: {
        cities: row.cities,
        minBedrooms: row.min_bedrooms,
        propertyTypes: row.property_types,
      },
    }), { headers });
  } catch {
    console.error("catalog.filters_unavailable");
    return Response.json(
      { error: "Search options are temporarily unavailable." },
      { status: 503, headers },
    );
  }
}

export function OPTIONS(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  return response ?? new Response(null, { status: 204, headers });
}
