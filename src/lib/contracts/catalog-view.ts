import type { Property, Sponsor } from "@/types";
import { selectSponsorForProperty } from "../sponsor-selection";
import {
  validateListingCatalog,
  type CatalogIssue,
} from "./listing-catalog";

export type CatalogView =
  | {
      success: true;
      properties: Property[];
      featuredSponsor: Sponsor | null;
    }
  | {
      success: false;
      issues: CatalogIssue[];
    };

export function buildCatalogView(input: unknown): CatalogView {
  const result = validateListingCatalog(input);

  if (!result.success) {
    return { success: false, issues: result.issues };
  }

  const catalog = result.data;
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

  const properties: Property[] = catalog.properties.map((property) => ({
    id: property.property_id,
    address: property.address.street,
    city: `${property.address.city}, ${property.address.state}`,
    price: money.format(property.price),
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms,
    imageUrl: "/assets/property-listing.jpg",
    imageAlt: "Illustrative house photograph for a fictional listing.",
  }));

  // The homepage partner belongs to the first featured property.
  // Eligibility uses the catalog's reproducible demonstration date.
  const firstProperty = catalog.properties[0];
  const sponsorsById = new Map(
    catalog.sponsors.map((sponsor) => [
      sponsor.sponsor_id.toLowerCase(),
      sponsor,
    ]),
  );

  const candidates = firstProperty.local_sponsors.map((link) => {
    // The complete catalog validator has already checked references.
    const sponsor = sponsorsById.get(link.sponsor_id.toLowerCase())!;

    return {
      id: sponsor.sponsor_id,
      name: sponsor.name,
      tier: sponsor.tier,
      status: sponsor.status,
      distanceMiles: link.distance_miles,
      impressions: link.impressions,
      startDate: sponsor.start_date,
      endDate: sponsor.end_date,
      zipCode: sponsor.zip_code,
      destinationUrl: sponsor.destination_url,
    };
  });

  const selected = selectSponsorForProperty(
    candidates,
    firstProperty.zip_code,
    catalog.as_of_date,
  );

  const featuredSponsor: Sponsor | null = selected
    ? {
        id: selected.id,
        name: selected.name,
        tier: selected.tier,
        status: selected.status,
        destinationUrl: selected.destinationUrl,
        bannerUrl: "/assets/business-partner.jpg",
        bannerAlt: "Illustrative photograph for a fictional business partner.",
      }
    : null;

  return { success: true, properties, featuredSponsor };
}
