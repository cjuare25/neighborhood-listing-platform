import {
  createOwnProperty,
  publicListings,
  verifiedActor,
} from "@/lib/lab5/database";
import { createPropertySchema } from "@/lib/lab5/contracts";
import {
  prepareRequest,
  safeError,
  validatedBody,
} from "@/lib/lab5/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { headers, rejection } = await prepareRequest(request);
  if (rejection) return rejection;

  try {
    return Response.json(
      { properties: await publicListings() }, { headers },
    );
  } catch (error) {
    return safeError(error, headers);
  }
}

export async function POST(request: Request) {
  const { headers, rejection } = await prepareRequest(request);
  if (rejection) return rejection;

  try {
    const actor = await verifiedActor(request);
    const input = await validatedBody(request, createPropertySchema);
    const property = await createOwnProperty(actor, input);
    return Response.json({ property }, { status: 201, headers });
  } catch (error) {
    return safeError(error, headers);
  }
}
