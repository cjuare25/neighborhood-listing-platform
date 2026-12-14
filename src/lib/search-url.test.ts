import { describe, expect, it } from "vitest";
import {
  readListingSearch,
  propertyRequestUrl,
  listingSearchUrl,
  clearedListingSearchUrl,
} from "./search-url";

describe("listing search URLs", () => {
  it("uses defaults for an empty search", () => {
    expect(propertyRequestUrl("")).toBe("/api/properties");
  });

  it("encodes city and bedroom filters for the API", () => {
    expect(propertyRequestUrl("?city=Pasadena%2C+CA&minBedrooms=2"))
      .toBe("/api/properties?city=Pasadena%2C+CA&minBedrooms=2");
  });

  it("keeps tracking parameters out of API requests", () => {
    expect(propertyRequestUrl("?utm_source=class&minBedrooms=3"))
      .toBe("/api/properties?minBedrooms=3");
  });

  it("rejects duplicate supported parameters", () => {
    expect(() => readListingSearch("?city=A&city=B")).toThrow();
  });

  it("rejects malformed linked filters", () => {
    expect(() => readListingSearch("?minBedrooms=-1")).toThrow();
  });

  it("preserves price, type, tracking parameters, and the page anchor", () => {
    const result = listingSearchUrl(
      "https://site.example/?minPrice=700000&propertyType=condo&utm_source=class#listings",
      { city: "Pasadena, CA", minBedrooms: 2 },
    );
    const url = new URL(result, "https://site.example");
    expect(url.searchParams.get("minPrice")).toBe("700000");
    expect(url.searchParams.get("propertyType")).toBe("condo");
    expect(url.searchParams.get("utm_source")).toBe("class");
    expect(url.searchParams.get("city")).toBe("Pasadena, CA");
    expect(url.hash).toBe("#listings");
  });

  it("omits default city and bedroom values", () => {
    expect(listingSearchUrl(
      "https://site.example/?city=Pasadena&minBedrooms=2",
      { city: "", minBedrooms: 0 },
    )).toBe("/");
  });

  it("clears supported filters while preserving unrelated URL state", () => {
    expect(clearedListingSearchUrl(
      "https://site.example/?city=Pasadena&minBedrooms=2&minPrice=10&utm_source=class#listings",
    )).toBe("/?utm_source=class#listings");
  });
});
