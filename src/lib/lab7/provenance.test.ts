import { describe, expect, it } from "vitest";
import { briefDigest, selectCurrentPublication } from "./provenance";

const now = Date.parse("2026-12-20T12:00:00.000Z");
const facts = {
  demonstration: true,
  businessName: "Echo Demo Coffee",
  offer: "10% off drip coffee",
  address: "100 Example Way, Example City (fictional)",
  startsAt: "2026-12-01T00:00:00.000Z",
  endsAt: "2028-01-01T00:00:00.000Z",
  destinationUrl: "https://example.com/lab7-coffee",
};
const brief = {
  ...facts,
  id: "echo-demo-coffee-v1",
  version: 1,
  status: "approved",
  reviewedBy: "Fictional brief reviewer",
  reviewedAt: "2026-12-19T10:00:00.000Z",
  facts: { F0: "Fictional classroom demonstration." },
};
const publication = {
  id: "test-publication",
  briefId: brief.id,
  briefVersion: 1,
  sourceBriefSha256: briefDigest(brief),
  sourceVariantId: "chatgpt-1",
  status: "approved",
  text: "Echo Demo Coffee: 10% off drip coffee. Fictional classroom offer.",
  sourceFacts: facts,
  approvedBy: "Fictional copy reviewer",
  approvedAt: "2026-12-19T11:00:00.000Z",
};

describe("approval provenance", () => {
  it("accepts an approved publication bound to the reviewed brief", () => {
    expect(selectCurrentPublication(publication, brief, now))
      .toEqual(publication);
  });

  it.each([
    { offer: "20% off drip coffee" },
    { businessName: "Different business" },
    { endsAt: "2027-01-01T00:00:00.000Z" },
    { facts: { F0: "Changed source statement." } },
    { status: "draft" },
    { status: "rejected" },
    { reviewedBy: null },
    { reviewedAt: "2026-12-21T00:00:00.000Z" },
    { reviewedAt: "2026-12-19T11:30:00.000Z" },
  ])("invalidates stale or unreviewed briefs: %j", (change) => {
    expect(selectCurrentPublication(
      publication, { ...brief, ...change }, now,
    )).toBeNull();
  });

  it("rejects mismatched fact snapshots even with the current brief digest", () => {
    expect(selectCurrentPublication({
      ...publication,
      sourceFacts: { ...facts, offer: "An unreviewed offer" },
    }, brief, now)).toBeNull();
  });

  it("does not treat object-key ordering as a factual change", () => {
    const reordered = Object.fromEntries(Object.entries(brief).reverse());
    expect(briefDigest(reordered)).toBe(briefDigest(brief));
    expect(selectCurrentPublication(publication, reordered, now))
      .not.toBeNull();
  });

  it("fails closed when the source brief is missing", () => {
    expect(selectCurrentPublication(publication, null, now)).toBeNull();
  });
});
