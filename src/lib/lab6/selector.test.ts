import { describe, expect, it } from "vitest";
import {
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

describe("contextual sponsor selection", () => {
  it("matches the exact property ZIP", () => {
    expect(selectSponsor(context, [campaign])?.matchKind).toBe("exact_zip");
  });

  it("matches a documented nearby ZIP at the radius boundary", () => {
    const nearby = {
      ...campaign, primaryZip: "91104",
      nearby: [{
        zipCode: "91101", distanceMiles: 3, source: "approved_reference",
      }],
    };
    expect(selectSponsor(context, [nearby])?.matchKind).toBe("nearby");
  });

  it.each([
    { sponsorActive: false },
    { campaignActive: false },
    { approvalStatus: "PENDING" },
    { approvalStatus: "REJECTED" },
    { placement: "results_banner" },
    { endsAt: "2026-12-17T12:00:00.000Z" },
    { startsAt: "2026-12-18T00:00:00.000Z" },
    { destinationUrl: "javascript:alert(1)" },
    { destinationUrl: "https://unapproved.example/" },
  ])("rejects ineligible campaign: %j", (change) => {
    expect(selectSponsor(context, [{ ...campaign, ...change }])).toBeNull();
  });

  it("includes the campaign start instant", () => {
    expect(selectSponsor({
      ...context, nowMs: Date.parse(campaign.startsAt),
    }, [campaign])).not.toBeNull();
  });

  it("breaks ties by campaign ID regardless of array order", () => {
    const other = {
      ...campaign, campaignId: "00000000-0000-4000-8000-000000000011",
    };
    expect(selectSponsor(context, [other, campaign])?.campaignId)
      .toBe(campaign.campaignId);
    expect(selectSponsor(context, [campaign, other])?.campaignId)
      .toBe(campaign.campaignId);
  });

  it("rejects duplicate campaign IDs rather than depending on order", () => {
    expect(selectSponsor(context, [campaign, { ...campaign, priority: 99 }]))
      .toBeNull();
  });

  it("returns no match for empty or unrelated data", () => {
    expect(selectSponsor(context, [])).toBeNull();
    expect(selectSponsor({ ...context, zipCode: "99999" }, [campaign])).toBeNull();
  });

  it("does not mutate frozen input", () => {
    const frozen = Object.freeze({ ...campaign });
    expect(selectSponsor(context, Object.freeze([frozen]))).not.toBeNull();
    expect(frozen.priority).toBe(10);
  });
});

describe("documented ranking order", () => {
  const nearby: SponsorCandidate = {
    ...campaign,
    campaignId: "00000000-0000-4000-8000-000000000030",
    primaryZip: "91104",
    nearby: [{
      zipCode: "91101",
      distanceMiles: 2,
      source: "approved_reference",
    }],
  };

  it("ranks higher priority before exact ZIP specificity", () => {
    const higher = { ...nearby, priority: campaign.priority + 1 };
    for (const candidates of [[campaign, higher], [higher, campaign]]) {
      expect(selectSponsor(context, candidates)?.campaignId)
        .toBe(higher.campaignId);
    }
  });

  it("prefers exact ZIP when priorities tie", () => {
    for (const candidates of [[campaign, nearby], [nearby, campaign]]) {
      expect(selectSponsor(context, candidates)?.campaignId)
        .toBe(campaign.campaignId);
    }
  });

  it("prefers the shorter nearby distance when priorities tie", () => {
    const closer: SponsorCandidate = {
      ...nearby,
      campaignId: "00000000-0000-4000-8000-000000000040",
      nearby: [{
        zipCode: "91101",
        distanceMiles: 1,
        source: "approved_reference",
      }],
    };
    for (const candidates of [[nearby, closer], [closer, nearby]]) {
      expect(selectSponsor(context, candidates)?.campaignId)
        .toBe(closer.campaignId);
    }
  });
});
