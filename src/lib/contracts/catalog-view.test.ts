import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildCatalogView } from "./catalog-view";
import { ListingCatalogSchema } from "./listing-catalog";

function readJson(relativePath: string): unknown {
  return JSON.parse(
    readFileSync(new URL(relativePath, import.meta.url), "utf8"),
  );
}

function validCatalog() {
  return ListingCatalogSchema.parse(
    readJson("../../../data/fixtures/valid-catalog.json"),
  );
}

describe("validated catalog presentation boundary", () => {
  it("prepares five generated properties without changing their UUIDs", () => {
    const raw = readJson("../../../data/generated/listings-v2.raw.json");
    const source = ListingCatalogSchema.parse(raw);
    const view = buildCatalogView(raw);

    expect(view.success).toBe(true);
    if (!view.success) throw new Error("Expected valid generated data.");

    expect(view.properties).toHaveLength(5);
    expect(view.properties.map((property) => property.id)).toEqual(
      source.properties.map((property) => property.property_id),
    );
    expect(view.properties[0].price).toBe(
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(source.properties[0].price),
    );
  });

  it.each([
    "missing-id",
    "negative-price",
    "bad-zip",
    "unknown-property-field",
  ])("exposes no renderable records for %s", (name) => {
    const input = readJson(
      `../../../data/fixtures/invalid/${name}.json`,
    );
    const view = buildCatalogView(input);

    expect(view.success).toBe(false);
    expect(view).not.toHaveProperty("properties");
    expect(view).not.toHaveProperty("featuredSponsor");
  });

  it("selects the linked eligible sponsor", () => {
    const catalog = validCatalog();
    const view = buildCatalogView(catalog);

    expect(view.success).toBe(true);
    if (!view.success) throw new Error("Expected valid fixture.");
    expect(view.featuredSponsor?.id).toBe(catalog.sponsors[0].sponsor_id);
  });

  it.each(["pending", "expired", "future", "wrong-zip", "unlinked"])(
    "renders no sponsor when it is %s",
    (reason) => {
      const catalog = validCatalog();

      if (reason === "pending") catalog.sponsors[0].status = "PENDING";
      if (reason === "expired") {
        catalog.sponsors[0].end_date = "2026-01-02";
      }
      if (reason === "future") {
        catalog.sponsors[0].start_date = "2027-01-01";
        catalog.sponsors[0].end_date = "2027-12-31";
      }
      if (reason === "wrong-zip") catalog.sponsors[0].zip_code = "99999";
      if (reason === "unlinked") catalog.properties[0].local_sponsors = [];

      const view = buildCatalogView(catalog);
      expect(view.success).toBe(true);
      if (!view.success) throw new Error("Expected structurally valid data.");
      expect(view.featuredSponsor).toBeNull();
    },
  );
});
