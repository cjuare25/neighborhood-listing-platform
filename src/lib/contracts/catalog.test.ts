import { describe, expect, it } from "vitest";
import {
  propertySchema,
  sponsorSchema,
  propertiesResponseSchema,
} from "./catalog";

const property = {
  id: 1,
  address: "125 Maple Street",
  city: "Los Angeles, CA",
  price: "$725,000",
  bedrooms: 3,
  bathrooms: 2,
  imageUrl: "/assets/property-listing.jpg",
  imageAlt: "Illustrative single-story house.",
};

const sponsor = {
  id: 1,
  name: "Demonstration business",
  tier: "GOLD",
  destinationUrl: "https://example.com/demo",
  bannerUrl: "/assets/business-partner.jpg",
  bannerAlt: "Illustrative business storefront.",
  status: "APPROVED",
};

describe("shared catalog contracts", () => {
  it("accepts the existing property display model", () => {
    expect(propertySchema.safeParse(property).success).toBe(true);
  });

  it("rejects unknown property fields", () => {
    expect(propertySchema.safeParse({
      ...property, unexpected: true,
    }).success).toBe(false);
  });

  it.each([
    "https://external.example/photo.jpg",
    "//external.example/photo.jpg",
    "/assets/bad image.jpg",
    "/assets\\photo.jpg",
  ])("rejects unsupported image path: %s", (imageUrl) => {
    expect(propertySchema.safeParse({
      ...property, imageUrl,
    }).success).toBe(false);
  });

  it("rejects a JavaScript detail destination", () => {
    expect(propertySchema.safeParse({
      ...property, detailUrl: "javascript:alert(1)",
    }).success).toBe(false);
  });

  it("requires descriptive image text", () => {
    expect(propertySchema.safeParse({
      ...property, imageAlt: "   ",
    }).success).toBe(false);
  });

  it("enforces the 50-property response limit", () => {
    expect(propertiesResponseSchema.safeParse({
      properties: Array.from({ length: 51 }, () => property),
    }).success).toBe(false);
  });

  it("accepts a demonstration sponsor", () => {
    expect(sponsorSchema.safeParse(sponsor).success).toBe(true);
  });

  it("rejects an unsafe sponsor destination", () => {
    expect(sponsorSchema.safeParse({
      ...sponsor, destinationUrl: "javascript:alert(1)",
    }).success).toBe(false);
  });
});
