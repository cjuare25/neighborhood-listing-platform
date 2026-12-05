import { z } from "zod";

export const AMENITIES = [
  "parking",
  "air_conditioning",
  "in_unit_laundry",
  "balcony",
  "yard",
  "pool",
] as const;

const STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
  "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
  "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
  "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
  "DC",
] as const;

const text = z.string().min(1).max(200).regex(/\S/, "Must not be blank.");
const zipCode = z.string().regex(/^\d{5}$/, "Expected a five-digit US ZIP.");

export const SponsorTierSchema = z.enum(["SILVER", "GOLD", "PLATINUM"]);
export const SponsorStatusSchema = z.enum(["PENDING", "APPROVED", "REJECTED"]);

export const PropertySponsorSchema = z.strictObject({
  sponsor_id: z.uuid(),
  distance_miles: z.number().nonnegative(),
  impressions: z.number().int().nonnegative(),
});

export const PropertySchema = z.strictObject({
  property_id: z.uuid(),
  address: z.strictObject({
    street: text,
    city: text,
    state: z.enum(STATES),
    country: z.literal("US"),
  }),
  price: z.number().nonnegative().multipleOf(0.01),
  bedrooms: z.number().int().nonnegative(),
  bathrooms: z.number().nonnegative().multipleOf(0.5),
  square_feet: z.number().int().nonnegative(),
  amenities: z.array(z.enum(AMENITIES)).max(AMENITIES.length),
  zip_code: zipCode,
  local_sponsors: z.array(PropertySponsorSchema),
});

export const SponsorSchema = z.strictObject({
  sponsor_id: z.uuid(),
  name: text,
  tier: SponsorTierSchema,
  status: SponsorStatusSchema,
  destination_url: z.url().regex(/^https:\/\//, "Expected HTTPS."),
  zip_code: zipCode,
  start_date: z.iso.date(),
  end_date: z.iso.date(),
});

export const ListingCatalogSchema = z.strictObject({
  synthetic: z.literal(true),
  as_of_date: z.iso.date(),
  properties: z.array(PropertySchema).min(1),
  sponsors: z.array(SponsorSchema),
});

export type PropertyRecord = z.infer<typeof PropertySchema>;
export type SponsorRecord = z.infer<typeof SponsorSchema>;
export type PropertySponsorRecord = z.infer<typeof PropertySponsorSchema>;
export type ListingCatalog = z.infer<typeof ListingCatalogSchema>;

export interface CatalogIssue {
  path: string;
  code: string;
  message: string;
}

export type CatalogValidationResult =
  | { success: true; data: ListingCatalog }
  | { success: false; issues: CatalogIssue[] };

export function validateListingCatalog(input: unknown): CatalogValidationResult {
  const parsed = ListingCatalogSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.map(String).join(".") || "$",
        code: issue.code,
        message: issue.message,
      })),
    };
  }

  const data = parsed.data;
  const issues: CatalogIssue[] = [];
  const add = (path: string, code: string, message: string) => {
    issues.push({ path, code, message });
  };
  const sponsorIds = new Set<string>();
  const propertyIds = new Set<string>();

  data.sponsors.forEach((sponsor, index) => {
    const id = sponsor.sponsor_id.toLowerCase();
    if (sponsorIds.has(id)) {
      add(`sponsors.${index}.sponsor_id`, "duplicate_sponsor_id", "Sponsor ID must be unique.");
    }
    sponsorIds.add(id);

    if (sponsor.start_date > sponsor.end_date) {
      add(`sponsors.${index}.end_date`, "invalid_date_range", "End date must not precede start date.");
    }
  });

  data.properties.forEach((property, index) => {
    const prefix = `properties.${index}`;
    const id = property.property_id.toLowerCase();
    if (propertyIds.has(id)) {
      add(`${prefix}.property_id`, "duplicate_property_id", "Property ID must be unique.");
    }
    propertyIds.add(id);

    const amenities = new Set<string>();
    property.amenities.forEach((amenity, position) => {
      if (amenities.has(amenity)) {
        add(`${prefix}.amenities.${position}`, "duplicate_amenity", "Amenity must not be repeated.");
      }
      amenities.add(amenity);
    });

    const links = new Set<string>();
    property.local_sponsors.forEach((link, position) => {
      const sponsorId = link.sponsor_id.toLowerCase();
      const path = `${prefix}.local_sponsors.${position}.sponsor_id`;

      if (!sponsorIds.has(sponsorId)) {
        add(path, "unknown_sponsor_id", "Sponsor reference is absent from the catalog.");
      }
      if (links.has(sponsorId)) {
        add(path, "duplicate_sponsor_link", "Property/sponsor pair must be unique.");
      }
      links.add(sponsorId);
    });
  });

  return issues.length
    ? { success: false, issues }
    : { success: true, data };
}
