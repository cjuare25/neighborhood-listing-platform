import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { issueReceipt, verifyReceipt } from "./receipt";

const input = {
  propertyId: "00000000-0000-4000-8000-000000000001",
  campaignId: "00000000-0000-4000-8000-000000000010",
  sponsorId: "00000000-0000-4000-8000-000000000020",
  placement: "property_detail" as const,
};
const now = Date.parse("2026-12-17T12:00:00.000Z");

function setup() {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fictional-test-key-".repeat(4));
}

afterEach(() => vi.unstubAllEnvs());

describe("signed placement receipts", () => {
  it("preserves the selected property, campaign, sponsor, and placement", () => {
    setup();
    const token = issueReceipt(input, now);
    expect(verifyReceipt(token, now)).toMatchObject(input);
  });

  it("creates a distinct receipt for each placement", () => {
    setup();
    const first = verifyReceipt(issueReceipt(input, now), now);
    const second = verifyReceipt(issueReceipt(input, now), now);
    expect(first?.receiptId).not.toBe(second?.receiptId);
  });

  it("rejects modified payloads", () => {
    setup();
    const token = issueReceipt(input, now);
    const [version, payload, signature] = token.split(".");
    const changed = JSON.parse(Buffer.from(payload, "base64url").toString());
    changed.placement = "results_banner";
    const forged = Buffer.from(JSON.stringify(changed)).toString("base64url");
    expect(verifyReceipt(
      [version, forged, signature].join("."), now,
    )).toBeNull();
  });

  it("rejects a receipt signed under a different key", () => {
    setup();
    const token = issueReceipt(input, now);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "different-fictional-key-".repeat(4));
    expect(verifyReceipt(token, now)).toBeNull();
  });

  it("accepts just before expiry and rejects at expiry", () => {
    setup();
    const token = issueReceipt(input, now);
    expect(verifyReceipt(token, now + 599999)).not.toBeNull();
    expect(verifyReceipt(token, now + 600000)).toBeNull();
  });

  it("rejects receipts before their issue time", () => {
    setup();
    expect(verifyReceipt(issueReceipt(input, now), now - 1)).toBeNull();
  });

  it.each(["", "v2.a.b", "v1.!.!", "a".repeat(2049)])(
    "rejects malformed input", (token) => {
      setup();
      expect(verifyReceipt(token, now)).toBeNull();
    },
  );

  it("contains no service key or visitor identity fields", () => {
    setup();
    const token = issueReceipt(input, now);
    const payload = JSON.parse(
      Buffer.from(token.split(".")[1], "base64url").toString(),
    );
    expect(Object.keys(payload).sort()).toEqual([
      "campaignId", "expiresAt", "issuedAt", "placement",
      "propertyId", "receiptId", "sponsorId",
    ]);
    expect(token).not.toContain("fictional-test-key");
  });
});
