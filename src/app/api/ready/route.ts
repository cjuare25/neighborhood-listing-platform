import { getChaosDatabase } from "@/lib/chaos/database";
import { checkApiOrigin } from "@/lib/security/cors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  if (response) return response;

  if (process.env.CHAOS_DATABASE_ENABLED !== "true") {
    return Response.json(
      { status: "not-ready", database: "not-configured" },
      { status: 503, headers },
    );
  }

  try {
    await getChaosDatabase().query("SELECT 1");
    return Response.json(
      { status: "ready", database: "connected" },
      { headers },
    );
  } catch {
    return Response.json(
      { status: "not-ready", database: "unavailable" },
      { status: 503, headers },
    );
  }
}

export function OPTIONS(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  return response ?? new Response(null, { status: 204, headers });
}
