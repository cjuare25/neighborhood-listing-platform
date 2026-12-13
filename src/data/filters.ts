import { filterOptionsSchema } from "@/lib/contracts/catalog";

export const sampleFilterOptions = filterOptionsSchema.parse({
  cities: ["Long Beach, CA", "Los Angeles, CA", "Pasadena, CA"],
  minBedrooms: [0, 1, 2, 3, 4],
  propertyTypes: ["all", "single-family", "condo", "townhouse"],
});
