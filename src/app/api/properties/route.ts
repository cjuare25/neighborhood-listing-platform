import { sampleProperties } from "@/data/properties";
import { getChaosDatabase } from "@/lib/chaos/database";
import type { Property } from "@/types";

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

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  // Normal deployments retain the existing demonstration data.
  // Only the explicit lab setting activates the isolated local database.
  if (process.env.CHAOS_DATABASE_ENABLED !== "true") {
    return Response.json({ properties: sampleProperties }, { headers });
  }

  try {
    const result = await getChaosDatabase().query<PropertyRow>(`
      SELECT id, address, city, price, bedrooms, bathrooms,
             image_url, image_alt
      FROM properties
      ORDER BY id
      LIMIT 100
    `);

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
