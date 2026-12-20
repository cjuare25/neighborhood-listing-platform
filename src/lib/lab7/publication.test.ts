import { describe, expect, it } from "vitest";
import {
  publicationState,
  selectApprovedCopy,
  type Publication,
} from "./publication";

const now = Date.parse("2026-12-20T12:00:00.000Z");

const approved: Publication = {
  id: "test-publication",
  briefId: "echo-demo-coffee-v1",
  briefVersion: 1,
  sourceBriefSha256: "a".repeat(64),
  sourceVariantId: "chatgpt-1",
  status: "approved",
  text: "Echo Demo Coffee: 10% off drip coffee. Fictional classroom offer.",
  sourceFacts: {
    demonstration: true,
    businessName: "Echo Demo Coffee",
    offer: "10% off drip coffee",
    address: "100 Example Way, Example City (fictional)",
    startsAt: "2026-12-01T00:00:00.000Z",
    endsAt: "2028-01-01T00:00:00.000Z",
    destinationUrl: "https://example.com/lab7-coffee",
  },
  approvedBy: "Fictional test reviewer",
  approvedAt: "2026-12-19T12:00:00.000Z",
};

describe("Lab 7 publication eligibility", () => {
  it("returns approved content within its date range", () => {
    expect(selectApprovedCopy(approved, now)).toEqual(approved);
  });

  it.each(["draft", "rejected", "expired"] as const)(
    "does not display content marked %s",
    (status) => {
      const record = { ...approved, status };
      expect(publicationState(record, now)).toBe(status);
      expect(selectApprovedCopy(record, now)).toBeNull();
    },
  );

  it.each([
    { approvedBy: null },
    { approvedBy: "" },
    { approvedAt: null },
    { approvedAt: "not-a-date" },
    { approvedAt: "2026-12-21T00:00:00.000Z" },
  ])("rejects missing or invalid approval evidence: %j", (change) => {
    expect(selectApprovedCopy({ ...approved, ...change }, now)).toBeNull();
  });

  it("includes the exact start instant", () => {
    const record = {
      ...approved,
      approvedAt: "2026-11-30T00:00:00.000Z",
    };
    expect(selectApprovedCopy(
      record, Date.parse(record.sourceFacts.startsAt),
    )).not.toBeNull();
  });

  it("does not display a future offer", () => {
    const record = {
      ...approved,
      sourceFacts: {
        ...approved.sourceFacts,
        startsAt: "2026-12-21T00:00:00.000Z",
      },
    };
    expect(publicationState(record, now)).toBe("scheduled");
    expect(selectApprovedCopy(record, now)).toBeNull();
  });

  it("excludes the exact end instant", () => {
    const end = Date.parse(approved.sourceFacts.endsAt);
    expect(publicationState(approved, end)).toBe("expired");
    expect(selectApprovedCopy(approved, end)).toBeNull();
    expect(selectApprovedCopy(approved, end - 1)).not.toBeNull();
  });

  it.each([
    { endsAt: "2026-12-01T00:00:00.000Z" },
    { endsAt: "2026-11-30T00:00:00.000Z" },
    { startsAt: "invalid" },
  ])("rejects invalid offer dates: %j", (change) => {
    expect(selectApprovedCopy({
      ...approved,
      sourceFacts: { ...approved.sourceFacts, ...change },
    }, now)).toBeNull();
  });

  it("accepts 119 characters and rejects 120", () => {
    expect(selectApprovedCopy({
      ...approved, text: "A".repeat(119),
    }, now)).not.toBeNull();
    expect(selectApprovedCopy({
      ...approved, text: "A".repeat(120),
    }, now)).toBeNull();
  });

  it("counts Unicode code points consistently", () => {
    expect(selectApprovedCopy({
      ...approved, text: "☕".repeat(119),
    }, now)).not.toBeNull();
    expect(selectApprovedCopy({
      ...approved, text: "☕".repeat(120),
    }, now)).toBeNull();
  });

  it.each(["", " leading space", "trailing space ", "line\nbreak", "bad\u0000text"])(
    "rejects empty, untrimmed, or control-character copy: %j",
    (text) => {
      expect(selectApprovedCopy({ ...approved, text }, now)).toBeNull();
    },
  );

  it("rejects unknown publication fields", () => {
    expect(selectApprovedCopy({
      ...approved, unreviewedClaim: "Guaranteed results",
    }, now)).toBeNull();
  });

  it("rejects a real or substituted destination in this demo", () => {
    expect(selectApprovedCopy({
      ...approved,
      sourceFacts: {
        ...approved.sourceFacts,
        destinationUrl: "https://unapproved.example/",
      },
    }, now)).toBeNull();
  });

  it.each([NaN, Infinity, -1, 0.5])(
    "fails closed for an invalid clock: %s",
    (clock) => {
      expect(selectApprovedCopy(approved, clock)).toBeNull();
    },
  );

  it.each([null, undefined, {}, []])(
    "fails closed for missing or malformed data: %j",
    (input) => {
      expect(selectApprovedCopy(input, now)).toBeNull();
    },
  );
});
