import {
  Lab5Error,
  updateAuthorizedProperty,
  verifiedActor,
} from "@/lib/lab5/database";
import {
  adminPatchSchema,
  ownerPatchSchema,
  propertyIdSchema,
} from "@/lib/lab5/contracts";
import {
  prepareRequest,
  safeError,
  validatedBody,
} from "@/lib/lab5/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { headers, rejection } = await prepareRequest(request);
  if (rejection) return rejection;

  try {
    const { id } = await context.params;
    if (!propertyIdSchema.safeParse(id).success) {
      throw new Lab5Error(400, "Invalid property identifier.");
    }

    const actor = await verifiedActor(request);
    if (!["admin", "property_owner"].includes(actor.role)) {
      throw new Lab5Error(403, "This operation is not permitted.");
    }

    const schema = actor.role === "admin" ? adminPatchSchema : ownerPatchSchema;
    const input = await validatedBody(request, schema);
    const property = await updateAuthorizedProperty(actor, id, input);
    return Response.json({ property }, { headers });
  } catch (error) {
    return safeError(error, headers);
  }
}
