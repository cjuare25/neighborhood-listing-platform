import { z } from "zod";
import { validateSponsorDestinationUrl } from "../sponsor-url";

const localPath = z.string().min(1).refine(
  (value) => value.startsWith("/")
    && !value.startsWith("//")
    && !/[\\\s]/.test(value),
  "Expected a local path without whitespace or backslashes.",
);

export const sponsorTierSchema = z.enum(["SILVER", "GOLD", "PLATINUM"]);
export const sponsorStatusSchema = z.enum(["PENDING", "APPROVED", "REJECTED"]);

export const propertySchema = z.object({
  id: z.number().int().positive(),
  address: z.string().trim().min(1),
  city: z.string().trim().min(1),
  price: z.string().min(1),
  bedrooms: z.number().int().nonnegative(),
  bathrooms: z.number().nonnegative(),
  imageUrl: localPath,
  imageAlt: z.string().trim().min(1),
  detailUrl: localPath.optional(),
  agentPhone: z.string().regex(/^\+[1-9]\d{7,14}$/).optional(),
}).strict();

export const sponsorSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(1),
  tier: sponsorTierSchema,
  destinationUrl: z.string().refine(
    (value) => validateSponsorDestinationUrl({
      destinationUrl: value,
    }).success,
    "Expected an approved HTTPS destination format.",
  ),
  bannerUrl: localPath,
  bannerAlt: z.string().trim().min(1),
  status: sponsorStatusSchema,
}).strict();

export const propertiesResponseSchema = z.object({
  properties: z.array(propertySchema).max(50),
}).strict();

export const sponsorsResponseSchema = z.object({
  sponsors: z.array(sponsorSchema).max(1),
}).strict();

export const filterOptionsSchema = z.object({
  cities: z.array(z.string().trim().min(1).max(100)).min(1).max(100)
    .refine((values) => new Set(values).size === values.length),
  minBedrooms: z.array(z.number().int().min(0).max(4)).min(1).max(5)
    .refine((values) => new Set(values).size === values.length),
  propertyTypes: z.array(
    z.enum(["all", "single-family", "condo", "townhouse"]),
  ).min(1).max(4)
    .refine((values) => new Set(values).size === values.length),
}).strict();

export const filtersResponseSchema = z.object({
  filters: filterOptionsSchema,
}).strict();
