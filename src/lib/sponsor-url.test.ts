import { describe, expect, it } from "vitest";

import {
  isPlaceholderSponsorDestination,
  validateSponsorDestinationUrl,
} from "./sponsor-url";

describe("validateSponsorDestinationUrl", () => {
  it("accepts a valid HTTPS sponsor URL", () => {
    const result = validateSponsorDestinationUrl({
      destinationUrl:
        "https://partners.example.com/offers/neighborhood",
    });

    expect(result).toEqual({
      success: true,
      data: {
        destinationUrl:
          "https://partners.example.com/offers/neighborhood",
      },
    });
  });

  it("rejects an unsafe HTTP sponsor URL", () => {
    const result = validateSponsorDestinationUrl({
      destinationUrl: "http://partners.example.com/offer",
    });

    expect(result).toEqual({
      success: false,
      error: {
        code: "INVALID_SPONSOR_URL",
        field: "destinationUrl",
        issues: [
          {
            path: "destinationUrl",
            message: "Sponsor URL must use HTTPS.",
          },
        ],
      },
    });
  });
});

describe("documentation placeholder destinations", () => {
  it.each([
    "https://example.com/down-to-earth-coffee",
    "https://www.example.com/offer",
    "https://partners.example.net/offer",
    "https://example.org/offer",
    "https://EXAMPLE.COM./offer",
  ])("identifies the placeholder %s", (url) => {
    expect(isPlaceholderSponsorDestination(url)).toBe(true);
  });

  it.each([
    "https://coffee.example-business.com/offer",
    "https://example.com.business.invalid/offer",
  ])("does not classify another hostname as a documentation domain: %s", (url) => {
    expect(isPlaceholderSponsorDestination(url)).toBe(false);
  });

  it("does not treat malformed input as permission to render a link", () => {
    expect(
      validateSponsorDestinationUrl({ destinationUrl: "not-a-url" }).success,
    ).toBe(false);
  });
});
