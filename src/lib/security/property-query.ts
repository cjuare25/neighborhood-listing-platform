import { z } from "zod";

const querySchema = z.object({
  minPrice: z.string()
    .regex(/^(0|[1-9][0-9]*)$/)
    .transform(Number)
    .pipe(z.number().int().min(0).max(100_000_000)),
  propertyType: z.enum(["all", "single-family", "condo", "townhouse"]),
}).strict();

export function parsePropertyQuery(params: URLSearchParams) {
  const allowed = new Set(["minPrice", "propertyType"]);

  for (const key of params.keys()) {
    if (!allowed.has(key) || params.getAll(key).length !== 1) {
      throw new Error("Unsupported or repeated query parameter.");
    }
  }

  return querySchema.parse({
    minPrice: params.get("minPrice") ?? "0",
    propertyType: params.get("propertyType") ?? "all",
  });
}
