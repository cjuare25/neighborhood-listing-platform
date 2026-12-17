import "server-only";

import { checkApiOrigin } from "@/lib/security/cors";
import { enforcePublicRateLimit } from "@/lib/security/rate-limit";
import { Lab5Error } from "@/lib/lab5/database";
import { lab6Database, Lab6Error, selectionForProperty } from "./database";
import { verifyReceipt } from "./receipt";

export { validatedBody } from "@/lib/lab5/http";

export async function prepareLab6Request(
  request: Request,
  allowedParameters: readonly string[] = [],
) {
  const origin = checkApiOrigin(request);
  const headers = origin.headers;
  headers.set("Cache-Control", "private, no-store");
  headers.set("Referrer-Policy", "no-referrer");

  if (origin.response) {
    return { headers, rejection: origin.response };
  }

  const limited = await enforcePublicRateLimit(request, headers);
  if (limited) return { headers, rejection: limited };

  const params = new URL(request.url).searchParams;
  for (const name of params.keys()) {
    if (
      !allowedParameters.includes(name)
      || params.getAll(name).length !== 1
    ) {
      return {
        headers,
        rejection: Response.json(
          { error: "Invalid request parameters." },
          { status: 400, headers },
        ),
      };
    }
  }
  return { headers, rejection: null };
}

export function lab6Failure(error: unknown, headers: Headers) {
  if (error instanceof Lab6Error || error instanceof Lab5Error) {
    return Response.json(
      { error: error.message },
      { status: error.status, headers },
    );
  }
  return Response.json(
    { error: "Sponsor service is unavailable." },
    { status: 503, headers },
  );
}

export async function currentPlacement(token: string) {
  const receipt = verifyReceipt(token);
  if (!receipt) {
    throw new Lab6Error(400, "Placement receipt is invalid or expired.");
  }

  const result = await selectionForProperty(
    receipt.propertyId, receipt.placement,
  );
  const selection = result.selection;
  if (
    !selection
    || selection.campaignId !== receipt.campaignId
    || selection.sponsorId !== receipt.sponsorId
  ) {
    throw new Lab6Error(410, "This sponsor placement is no longer available.");
  }

  return { receipt, context: result.context, selection };
}

export async function recordPlacementEvent(
  placement: Awaited<ReturnType<typeof currentPlacement>>,
  eventType: "impression" | "click",
) {
  const { receipt, context, selection } = placement;
  const inserted = await lab6Database(
    "/rest/v1/rpc/lab6_record_sponsor_event",
    "POST",
    {
      p_receipt_id: receipt.receiptId,
      p_event_type: eventType,
      p_campaign_id: selection.campaignId,
      p_sponsor_id: selection.sponsorId,
      p_placement: receipt.placement,
      p_zip_code: context.zipCode,
      p_geography_mode: context.geographyMode,
      p_geography_source: selection.geographySource,
      p_match_kind: selection.matchKind,
    },
  );
  if (typeof inserted !== "boolean") {
    throw new Lab6Error(503, "Sponsor service is unavailable.");
  }
  return inserted;
}
