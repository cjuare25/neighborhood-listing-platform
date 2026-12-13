import { parsePropertyQuery } from "./security/property-query";

export const listingParameterNames = [
  "city", "minBedrooms", "minPrice", "propertyType",
] as const;

export function readListingSearch(search: string) {
  const source = new URLSearchParams(search);
  const supported = new URLSearchParams();

  for (const name of listingParameterNames) {
    for (const value of source.getAll(name)) {
      supported.append(name, value);
    }
  }

  return parsePropertyQuery(supported);
}

export function propertyRequestUrl(search: string) {
  const filters = readListingSearch(search);
  const params = new URLSearchParams();

  if (filters.city) params.set("city", filters.city);
  if (filters.minBedrooms) {
    params.set("minBedrooms", String(filters.minBedrooms));
  }
  if (filters.minPrice) params.set("minPrice", String(filters.minPrice));
  if (filters.propertyType !== "all") {
    params.set("propertyType", filters.propertyType);
  }

  const query = params.toString();
  return "/api/properties" + (query ? "?" + query : "");
}

export function listingSearchUrl(
  href: string,
  filters: { city: string; minBedrooms: number },
) {
  const url = new URL(href);
  url.searchParams.delete("city");
  url.searchParams.delete("minBedrooms");

  if (filters.city) url.searchParams.set("city", filters.city);
  if (filters.minBedrooms) {
    url.searchParams.set("minBedrooms", String(filters.minBedrooms));
  }

  readListingSearch(url.search);
  return url.pathname + url.search + url.hash;
}

export function clearedListingSearchUrl(href: string) {
  const url = new URL(href);
  for (const name of listingParameterNames) url.searchParams.delete(name);
  return url.pathname + url.search + url.hash;
}
