import { describe, expect, it } from "vitest";
import { clientIdentity, MemoryCounter } from "./rate-limit";

describe("local rate counter", () => {
  it("counts through the limit and identifies request 101", () => {
    const counter = new MemoryCounter();
    for (let number = 1; number <= 101; number++) {
      expect(counter.consume("a", 1000).count).toBe(number);
    }
  });

  it("keeps clients separate", () => {
    const counter = new MemoryCounter();
    counter.consume("a", 1000);
    expect(counter.consume("b", 1000).count).toBe(1);
  });

  it("resets at expiry", () => {
    const counter = new MemoryCounter();
    counter.consume("a", 1000);
    expect(counter.consume("a", 901000).count).toBe(1);
  });

  it("does not extend the window", () => {
    const counter = new MemoryCounter();
    counter.consume("a", 1000);
    expect(counter.consume("a", 2000).remainingMs).toBe(899000);
  });
});

describe("client identity", () => {
  const request = new Request("http://localhost/api/properties", {
    headers: {
      "X-Real-IP": "192.0.2.10",
      "X-Forwarded-For": "192.0.2.99",
    },
  });

  it("ignores untrusted forwarded addresses", () => {
    expect(clientIdentity(request)).toBe("untrusted-client");
  });

  it("accepts the address from an explicitly trusted proxy", () => {
    expect(clientIdentity(request, true)).toBe("192.0.2.10");
  });

  it("rejects malformed addresses", () => {
    const malformed = new Request("http://localhost/api/properties", {
      headers: { "X-Real-IP": "invented-client" },
    });
    expect(clientIdentity(malformed, true)).toBe("untrusted-client");
  });
});
