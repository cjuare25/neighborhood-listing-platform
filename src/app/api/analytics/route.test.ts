import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("@/lib/chaos/database", () => ({
  getChaosDatabase: () => ({ query: mocks.query }),
}));

import { GET } from "./route";
import { sponsorCtrSql } from "@/lib/analytics/sponsor-ctr";

const testToken = "a".repeat(64);
const query = "?start=2026-01-01&end=2026-01-02&sponsorId=1";

function request(authorization?: string, search = query) {
  return new Request("http://localhost:8080/api/analytics" + search, {
    headers: authorization ? { Authorization: authorization } : {},
  });
}

describe("analytics authorization and database access", () => {
  beforeEach(() => {
    mocks.query.mockReset();
    vi.stubEnv("ANALYTICS_AUDIT_TOKEN", testToken);
    vi.stubEnv("CHAOS_DATABASE_ENABLED", "true");
    vi.stubEnv("SECURITY_HARDENING_ENABLED", "true");
    vi.stubEnv("FRONTEND_URL", "http://localhost:8080");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects missing authorization before querying", async () => {
    const response = await GET(request());
    expect(response.status).toBe(401);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it("rejects an incorrect credential before querying", async () => {
    const response = await GET(request("Bearer incorrect"));
    expect(response.status).toBe(401);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it("fails closed when the credential is unconfigured", async () => {
    vi.stubEnv("ANALYTICS_AUDIT_TOKEN", "");
    const response = await GET(request("Bearer " + testToken));
    expect(response.status).toBe(503);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it("fails closed outside the hardened isolated database mode", async () => {
    vi.stubEnv("SECURITY_HARDENING_ENABLED", "false");
    const response = await GET(request("Bearer " + testToken));
    expect(response.status).toBe(503);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it("rejects invalid parameters before querying", async () => {
    const response = await GET(request(
      "Bearer " + testToken, query + "&sponsorId=2",
    ));
    expect(response.status).toBe(400);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it("uses the shared SQL with bound parameters and prevents caching", async () => {
    mocks.query.mockResolvedValue({ rows: [{
      neighborhood_key: "synthetic-area",
      impressions: 4,
      clicked_impressions: 1,
      ctr_percent: "25.00",
    }] });

    const response = await GET(request("Bearer " + testToken));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(mocks.query).toHaveBeenCalledWith(sponsorCtrSql, [
      "2026-01-01T00:00:00.000Z",
      "2026-01-02T00:00:00.000Z",
      1,
    ]);

    const body = await response.json();
    expect(body.neighborhoods[0].ctr_percent).toBe("25.00");
    expect(JSON.stringify(body)).not.toContain(testToken);
  });

  it("returns a generic error without database diagnostics", async () => {
    mocks.query.mockRejectedValue(new Error("private database diagnostics"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await GET(request("Bearer " + testToken));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "Analytics are temporarily unavailable.",
    });
  });
});
