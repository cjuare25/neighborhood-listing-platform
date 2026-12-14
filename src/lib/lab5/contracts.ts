import { z } from "zod";

const address = z.string().trim().min(5).max(200).refine(
  (value) => !/[\u0000-\u001f\u007f]/.test(value),
  "Address contains control characters.",
);

const fields = {
  address,
  price: z.number().min(0).max(100_000_000).multipleOf(0.01),
  bedrooms: z.number().int().min(0).max(100),
  bathrooms: z.number().min(0).max(99.9).multipleOf(0.1),
  square_feet: z.number().int().min(1).max(1_000_000),
};

export const propertyIdSchema = z.string().uuid();

export const createPropertySchema = z.object(fields).strict();

export const ownerPatchSchema = z.object(fields).partial().strict().refine(
  (value) => Object.keys(value).length > 0,
  "Supply at least one editable field.",
);

export const adminPatchSchema = z.object({
  ...fields,
  status: z.enum(["draft", "pending", "approved", "rejected"]),
}).partial().strict().refine(
  (value) => Object.keys(value).length > 0,
  "Supply at least one editable field.",
);

export const listingSchema = z.object({
  id: propertyIdSchema,
  address: z.string(),
  price: z.number(),
  bedrooms: z.number().int(),
  bathrooms: z.number(),
  square_feet: z.number().int(),
  status: z.enum(["draft", "pending", "approved", "rejected"]),
  created_at: z.string().datetime({ offset: true }),
  updated_at: z.string().datetime({ offset: true }),
}).strict();

export const listingsResponseSchema = z.object({
  properties: z.array(listingSchema).max(50),
}).strict();
