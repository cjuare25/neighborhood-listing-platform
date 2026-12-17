import { z } from "zod";
import {
  currentPlacement,
  lab6Failure,
  prepareLab6Request,
  recordPlacementEvent,
  validatedBody,
} from "@/lib/lab6/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  receipt: z.string().min(1).max(2048),
}).strict();

export async function POST(request: Request) {
  const { headers, rejection } = await prepareLab6Request(request);
  if (rejection) return rejection;

  try {
    const body = await validatedBody(request, bodySchema);
    const placement = await currentPlacement(body.receipt);
    const recorded = await recordPlacementEvent(placement, "impression");
    return Response.json({ recorded }, { headers });
  } catch (error) {
    return lab6Failure(error, headers);
  }
}
