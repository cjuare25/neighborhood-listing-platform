import { describe, expect, it } from "vitest";
import { checkApiOrigin } from "./cors";

const frontend = "https://listings.example";

function request(origin?: string, extra: RequestInit = {}) {
  return new Request("https://api.example/api/properties", {
    ...extra,
    headers: {
      ...(origin === undefined ? {} : { Origin: origin }),
      ...extra.headers,
    },
  });
}

describe("API origin policy", () => {
  it("allows requests without an Origin header", () => {
    const result = checkApiOrigin(request(), frontend);
    expect(result.response).toBeNull();
    expect(result.headers.has("Access-Control-Allow-Origin")).toBe(false);
  });

  it("allows the exact configured origin", () => {
    const result = checkApiOrigin(request(frontend), frontend);
    expect(result.response).toBeNull();
    expect(result.headers.get("Access-Control-Allow-Origin")).toBe(frontend);
  });

  it.each([
    "https://evil.example",
    "https://listings.example.evil.example",
    "http://listings.example",
    "null",
  ])("rejects an unapproved origin: %s", (origin) => {
    const result = checkApiOrigin(request(origin), frontend);
    expect(result.response?.status).toBe(403);
    expect(result.headers.has("Access-Control-Allow-Origin")).toBe(false);
  });

  it("accepts an approved GET preflight", () => {
    const result = checkApiOrigin(request(frontend, {
      method: "OPTIONS",
      headers: {
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "Authorization, Content-Type",
      },
    }), frontend);
    expect(result.response).toBeNull();
    expect(result.headers.get("Access-Control-Allow-Methods"))
      .toBe("GET, HEAD, OPTIONS");
  });

  it("rejects an unsupported preflight method", () => {
    const result = checkApiOrigin(request(frontend, {
      method: "OPTIONS",
      headers: { "Access-Control-Request-Method": "DELETE" },
    }), frontend);
    expect(result.response?.status).toBe(403);
  });

  it("rejects an unsupported preflight header", () => {
    const result = checkApiOrigin(request(frontend, {
      method: "OPTIONS",
      headers: { "Access-Control-Request-Headers": "X-Unapproved" },
    }), frontend);
    expect(result.response?.status).toBe(403);
  });

  it("fails closed for invalid configuration", () => {
    expect(checkApiOrigin(request(), "*").response?.status).toBe(503);
  });
});
