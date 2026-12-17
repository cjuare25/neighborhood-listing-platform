import { describe, expect, it } from "vitest";
import {
  approvedDestination,
  selectSponsor,
  type SponsorCandidate,
  type SponsorContext,
} from "./selector";

const context: SponsorContext = {
  propertyId: "00000000-0000-4000-8000-000000000001",
  zipCode: "91101",
  placement: "property_detail",
  nowMs: Date.parse("2026-12-17T12:00:00.000Z"),
  geographyMode: "reference",
};

const campaign: SponsorCandidate = {
  campaignId: "00000000-0000-4000-8000-000000000010",
  sponsorId: "00000000-0000-4000-8000-000000000020",
  name: "Fictional sponsor",
  approvalStatus: "APPROVED",
  sponsorActive: true,
  campaignActive: true,
  placement: "property_detail",
  startsAt: "2026-12-01T00:00:00.000Z",
  endsAt: "2027-01-01T00:00:00.000Z",
  primaryZip: "91101",
  radiusMiles: 3,
  priority: 10,
  approvedHost: "example.com",
  destinationUrl: "https://example.com/",
  nearby: [],
};

describe("Gemini review regression cases", () => {
  it.each([
    "https://example.com/#",
    "https://:@example.com/",
    "https://@example.com/",
    "https://example.com/offer\u00a01",
    "https://example.com/offer\u20031",
    "https://example.com/offer\u30001",
    "https:example.com",
    "https:///example.com/",
  ])("rejects ambiguous or prohibited URL syntax: %s", (url) => {
    expect(approvedDestination(url, "example.com")).toBeNull();
  });

  it.each([
    "localhost.localdomain",
    "router.home.arpa",
    "portal.corp",
    "portal.intranet",
  ])("enforces the conservative hostname policy: %s", (host) => {
    expect(approvedDestination(`https://${host}/`, host)).toBeNull();
  });

  it("bounds direct helper inputs", () => {
    expect(approvedDestination(
      "https://example.com/" + "a".repeat(2048), "example.com",
    )).toBeNull();
    const host = "a.".repeat(126) + "example.com";
    expect(approvedDestination(`https://${host}/`, host)).toBeNull();
  });

  it("accepts an approved URL with ordinary query parameters", () => {
    expect(approvedDestination(
      "https://example.com/offer?campaign=demo", "example.com",
    )).toBe("https://example.com/offer?campaign=demo");
  });

  it("applies start-inclusive and end-exclusive millisecond boundaries", () => {
    const start = Date.parse(campaign.startsAt);
    const end = Date.parse(campaign.endsAt);
    for (const [nowMs, eligible] of [
      [start - 1, false], [start, true],
      [end - 1, true], [end, false],
    ] as const) {
      expect(selectSponsor(
        { ...context, nowMs }, [campaign],
      ) !== null).toBe(eligible);
    }
  });

  it.each(["9110", "911012", "91101-1234", " 91101", 91101])(
    "rejects malformed ZIP context: %j", (zipCode) => {
      expect(selectSponsor(
        { ...context, zipCode }, [campaign],
      )).toBeNull();
    },
  );

  it("preserves leading-zero ZIP codes", () => {
    expect(selectSponsor(
      { ...context, zipCode: "01234" },
      [{ ...campaign, primaryZip: "01234" }],
    )?.matchKind).toBe("exact_zip");
  });

  it("restricts synthetic geography and preserves its source", () => {
    const synthetic: SponsorCandidate = {
      ...campaign,
      primaryZip: "91104",
      nearby: [{
        zipCode: "91101",
        distanceMiles: 2,
        source: "synthetic_fixture",
      }],
    };
    expect(selectSponsor(context, [synthetic])).toBeNull();
    expect(selectSponsor(
      { ...context, geographyMode: "synthetic_demo" }, [synthetic],
    )?.geographySource).toBe("synthetic_fixture");

    const reference: SponsorCandidate = {
      ...synthetic,
      nearby: [{
        zipCode: "91101",
        distanceMiles: 2,
        source: "approved_reference",
      }],
    };
    expect(selectSponsor(
      context, [reference],
    )?.geographySource).toBe("approved_reference");
  });

  it("rejects identity fields in contextual input", () => {
    expect(selectSponsor(
      { ...context, userId: "visitor" }, [campaign],
    )).toBeNull();
    expect(selectSponsor(
      { ...context, ipAddress: "127.0.0.1" }, [campaign],
    )).toBeNull();
  });
});
