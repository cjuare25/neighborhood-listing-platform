import { enforcePublicRateLimit } from "@/lib/security/rate-limit";
import { checkApiOrigin } from "@/lib/security/cors";
import { sampleProperties } from "@/data/properties";
import { getChaosDatabase } from "@/lib/chaos/database";
import type { Property } from "@/types";
import { parsePropertyQuery } from "@/lib/security/property-query";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PropertyRow {
  id: number;
  address: string;
  city: string;
  price: string;
  bedrooms: number;
  bathrooms: string;
  image_url: string;
  image_alt: string;
}


export async function GET(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  if (response) return response;

  const limited = await enforcePublicRateLimit(request, headers);
  if (limited) return limited;

  let filters: ReturnType<typeof parsePropertyQuery>;

  try {
    filters = parsePropertyQuery(new URL(request.url).searchParams);
  } catch {
    return Response.json(
      {
        error: "Invalid query parameters.",
        details: "minPrice must be an integer from 0 to 100000000. "
          + "propertyType must be all, single-family, condo, or townhouse. "
          + "city is limited to 100 characters; minBedrooms must be 0 through 4. Unknown and repeated parameters are not accepted.",
      },
      { status: 400, headers },
    );
  }

  if (process.env.CHAOS_DATABASE_ENABLED !== "true") {
    // All three fictional sample homes are single-family properties.
    const properties = sampleProperties.filter((property) => {
      const numericPrice = Number(property.price.replace(/[$,]/g, ""));
      return numericPrice >= filters.minPrice
        && (
          filters.propertyType === "all"
          || filters.propertyType === "single-family"
        )
        && (filters.city === "" || property.city === filters.city)
        && property.bedrooms >= filters.minBedrooms;
    }).slice(0, 50);

    return Response.json({ properties }, { headers });
  }

  try {
    const result = await getChaosDatabase().query<PropertyRow>(
      `SELECT id, address, city, price, bedrooms, bathrooms,
              image_url, image_alt
       FROM properties
       WHERE price >= $1
         AND ($2::text = 'all' OR property_type = $2::text)
         AND ($3::text = '' OR city = $3::text)
         AND bedrooms >= $4
       ORDER BY id
       LIMIT 50`,
      [filters.minPrice, filters.propertyType, filters.city, filters.minBedrooms],
    );

    const properties: Property[] = result.rows.map((row) => ({
      id: row.id,
      address: row.address,
      city: row.city,
      price: new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }).format(Number(row.price)),
      bedrooms: row.bedrooms,
      bathrooms: Number(row.bathrooms),
      imageUrl: row.image_url,
      imageAlt: row.image_alt,
    }));

    return Response.json({ properties }, { headers });
  } catch {
    console.error("chaos.database.listings_unavailable");

    return Response.json(
      { error: "Property listings are temporarily unavailable." },
      { status: 500, headers },
    );
  }
}

export function OPTIONS(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  return response ?? new Response(null, { status: 204, headers });
}
