import { z } from "zod";

const querySchema = z.object({
  minPrice: z.string()
    .regex(/^(0|[1-9][0-9]*)$/)
    .transform(Number)
    .pipe(z.number().int().min(0).max(100_000_000)),
  propertyType: z.enum(["all", "single-family", "condo", "townhouse"]),
  city: z.string().max(100).refine(
    (value) => Array.from(value).every((character) => {
      const code = character.charCodeAt(0);
      return code >= 32 && code !== 127;
    }),
    "City must not contain control characters.",
  ).transform((value) => value.trim()),
  minBedrooms: z.enum(["0", "1", "2", "3", "4"]).transform(Number),
}).strict();

export function parsePropertyQuery(params: URLSearchParams) {
  const allowed = new Set(["minPrice", "propertyType", "city", "minBedrooms"]);

  for (const key of params.keys()) {
    if (!allowed.has(key) || params.getAll(key).length !== 1) {
      throw new Error("Unsupported or repeated query parameter.");
    }
  }

  return querySchema.parse({
    minPrice: params.get("minPrice") ?? "0",
    propertyType: params.get("propertyType") ?? "all",
    city: params.get("city") ?? "",
    minBedrooms: params.get("minBedrooms") ?? "0",
  });
}
