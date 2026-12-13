import { describe, expect, it } from "vitest";
import { parsePropertyQuery } from "./property-query";

describe("property query validation", () => {
  it("provides defaults when filters are omitted", () => {
    expect(parsePropertyQuery(new URLSearchParams())).toEqual({
      minPrice: 0,
      propertyType: "all",
      city: "",
      minBedrooms: 0,
    });
  });

  it("accepts the maximum price and an allowed property type", () => {
    expect(parsePropertyQuery(new URLSearchParams({
      minPrice: "100000000",
      propertyType: "condo",
    }))).toEqual({
      minPrice: 100000000,
      propertyType: "condo",
      city: "",
      minBedrooms: 0,
    });
  });

  it.each([
    "-1", "1.5", "NaN", "Infinity", "1e6", "",
    "100000001", "0 OR 1=1", "1; DROP TABLE properties",
  ])("rejects invalid minimum price: %s", (minPrice) => {
    expect(() => parsePropertyQuery(
      new URLSearchParams({ minPrice }),
    )).toThrow();
  });

  it.each(["apartment", "", "condo' OR '1'='1"])(
    "rejects unsupported property type: %s",
    (propertyType) => {
      expect(() => parsePropertyQuery(
        new URLSearchParams({ propertyType }),
      )).toThrow();
    },
  );

  it("rejects duplicate parameters", () => {
    expect(() => parsePropertyQuery(
      new URLSearchParams("minPrice=0&minPrice=999"),
    )).toThrow();
  });

  it("rejects unrecognized parameters", () => {
    expect(() => parsePropertyQuery(
      new URLSearchParams("unexpected=value"),
    )).toThrow();
  });
});
