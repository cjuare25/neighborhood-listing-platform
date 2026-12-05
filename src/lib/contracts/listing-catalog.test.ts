import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  ListingCatalogSchema,
  PropertySchema,
  validateListingCatalog,
  type ListingCatalog,
} from "./listing-catalog";

function fixture(name: string): unknown {
  return JSON.parse(readFileSync(
    new URL(`../../../data/fixtures/${name}`, import.meta.url),
    "utf8",
  ));
}

function baseline() {
  return ListingCatalogSchema.parse(fixture("valid-catalog.json"));
}

describe("listing data contract", () => {
  it("accepts a valid property and its complete catalog", () => {
    const catalog = baseline();
    expect(PropertySchema.safeParse(catalog.properties[0]).success).toBe(true);
    expect(validateListingCatalog(catalog).success).toBe(true);
  });

  it.each([
    ["missing-id", "invalid_type", "properties.0.property_id"],
    ["negative-price", "too_small", "properties.0.price"],
    ["bad-zip", "invalid_format", "properties.0.zip_code"],
    ["unknown-property-field", "unrecognized_keys", "properties.0"],
  ])("rejects %s for the expected reason", (name, code, path) => {
    const result = validateListingCatalog(fixture(`invalid/${name}.json`));
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.issues).toEqual(
        expect.arrayContaining([expect.objectContaining({ code, path })]),
      );
    }
  });

  const businessCases: [
    string,
    (catalog: ListingCatalog) => void,
    string,
  ][] = [
    ["duplicate property", (c) => {
      c.properties.push(structuredClone(c.properties[0]));
    }, "duplicate_property_id"],
    ["duplicate sponsor", (c) => {
      c.sponsors.push(structuredClone(c.sponsors[0]));
    }, "duplicate_sponsor_id"],
    ["duplicate link", (c) => {
      c.properties[0].local_sponsors.push(
        structuredClone(c.properties[0].local_sponsors[0]),
      );
    }, "duplicate_sponsor_link"],
    ["unknown sponsor", (c) => {
      c.properties[0].local_sponsors[0].sponsor_id =
        "b3100000-0000-4000-8000-000000000002";
    }, "unknown_sponsor_id"],
    ["duplicate amenity", (c) => {
      c.properties[0].amenities.push("parking");
    }, "duplicate_amenity"],
    ["reversed campaign dates", (c) => {
      c.sponsors[0].end_date = "2025-12-31";
    }, "invalid_date_range"],
  ];

  it.each(businessCases)("rejects %s", (_, mutate, code) => {
    const catalog = baseline();
    mutate(catalog);
    const result = validateListingCatalog(catalog);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.issues.some((issue) => issue.code === code)).toBe(true);
    }
  });

  it("does not coerce a string price to a number", () => {
    const catalog = baseline();
    const input = {
      ...catalog,
      properties: [{ ...catalog.properties[0], price: "725000" }],
    };
    expect(validateListingCatalog(input).success).toBe(false);
  });

  it("rejects unknown nested address fields", () => {
    const catalog = baseline();
    const property = catalog.properties[0];
    const input = {
      ...catalog,
      properties: [{
        ...property,
        address: { ...property.address, invented: "reject" },
      }],
    };
    expect(validateListingCatalog(input).success).toBe(false);
  });

  it("does not change the input during validation", () => {
    const input = fixture("invalid/unknown-property-field.json");
    const before = JSON.stringify(input);
    validateListingCatalog(input);
    expect(JSON.stringify(input)).toBe(before);
  });

  it("keeps the exported JSON Schema synchronized with Zod", () => {
    const exported = JSON.parse(readFileSync(
      new URL("../../../schemas/listing-catalog.schema.json", import.meta.url),
      "utf8",
    ));
    const expected = z.toJSONSchema(ListingCatalogSchema, {
      target: "draft-2020-12",
      io: "input",
    });
    expected.title = "Synthetic neighborhood listing catalog";
    expect(exported).toEqual(expected);
  });
});
