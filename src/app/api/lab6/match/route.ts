import { z } from "zod";
import { Lab6Error, selectionForProperty } from "@/lib/lab6/database";
import { lab6Failure, prepareLab6Request } from "@/lib/lab6/http";
import { issueReceipt } from "@/lib/lab6/receipt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  propertyId: z.string().uuid(),
  placement: z.enum(["property_detail", "results_banner"])
    .default("property_detail"),
}).strict();

export async function GET(request: Request) {
  const { headers, rejection } = await prepareLab6Request(
    request, ["propertyId", "placement"],
  );
  if (rejection) return rejection;

  try {
    const parsed = querySchema.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    if (!parsed.success) {
      throw new Lab6Error(400, "Invalid sponsor context.");
    }

    const { context, selection } = await selectionForProperty(
      parsed.data.propertyId, parsed.data.placement,
    );

    const page = {
      propertyId: context.propertyId,
      zipCode: context.zipCode,
      demonstration: context.geographyMode === "synthetic_demo",
    };

    if (!selection) {
      return Response.json({
        ...page,
        status: "house",
        message: "Explore your neighborhood. No eligible sponsor is available.",
      }, { headers });
    }

    const receipt = issueReceipt({
      propertyId: context.propertyId,
      campaignId: selection.campaignId,
      sponsorId: selection.sponsorId,
      placement: context.placement,
    }, context.nowMs);

    return Response.json({
      ...page,
      status: "matched",
      disclosure: page.demonstration
        ? "Sponsored · Demonstration sponsor"
        : "Sponsored",
      sponsor: {
        id: selection.sponsorId,
        campaignId: selection.campaignId,
        name: selection.name,
        matchKind: selection.matchKind,
        distanceMiles: selection.distanceMiles,
        geographySource: selection.geographySource,
        reason: selection.reason,
      },
      receipt,
      clickUrl: "/api/lab6/click?receipt=" + encodeURIComponent(receipt),
    }, { headers });
  } catch (error) {
    return lab6Failure(error, headers);
  }
}
