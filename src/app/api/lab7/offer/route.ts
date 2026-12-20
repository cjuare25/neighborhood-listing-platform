import { checkApiOrigin } from "@/lib/security/cors";
import { enforcePublicRateLimit } from "@/lib/security/rate-limit";
import { currentOffer } from "@/lib/lab7/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { headers, response } = checkApiOrigin(request);
  headers.set("Cache-Control", "private, no-store");
  if (response) return response;

  const limited = await enforcePublicRateLimit(request, headers);
  if (limited) return limited;

  if (new URL(request.url).searchParams.size > 0) {
    return Response.json(
      { error: "Query parameters are not supported." },
      { status: 400, headers },
    );
  }

  try {
    return Response.json(currentOffer(Date.now()), { headers });
  } catch {
    console.error("LAB7_PUBLICATION_UNAVAILABLE");
    return Response.json(
      { error: "Approved content is temporarily unavailable." },
      { status: 503, headers },
    );
  }
}
