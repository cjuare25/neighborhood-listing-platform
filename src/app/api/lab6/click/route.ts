import { Lab6Error } from "@/lib/lab6/database";
import {
  currentPlacement,
  lab6Failure,
  prepareLab6Request,
  recordPlacementEvent,
} from "@/lib/lab6/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { headers, rejection } = await prepareLab6Request(
    request, ["receipt"],
  );
  if (rejection) return rejection;

  try {
    const token = new URL(request.url).searchParams.get("receipt");
    if (!token || token.length > 2048) {
      throw new Lab6Error(400, "A placement receipt is required.");
    }

    // Re-fetch current eligibility and validate the stored URL in the selector.
    const placement = await currentPlacement(token);
    await recordPlacementEvent(placement, "click");

    headers.set("Location", placement.selection.destinationUrl);
    return new Response(null, { status: 302, headers });
  } catch (error) {
    return lab6Failure(error, headers);
  }
}

// HEAD requests must not create click events.
export function HEAD() {
  return new Response(null, {
    status: 405,
    headers: { Allow: "GET", "Cache-Control": "no-store" },
  });
}
