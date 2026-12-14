import { describe, expect, it } from "vitest";
import { parseAnalyticsQuery } from "./sponsor-ctr";

describe("analytics reporting-window validation", () => {
  const valid = "start=2026-01-01&end=2026-01-02&sponsorId=1";

  it("converts calendar dates to an explicit UTC window", () => {
    expect(parseAnalyticsQuery(new URLSearchParams(valid))).toEqual({
      start: "2026-01-01T00:00:00.000Z",
      end: "2026-01-02T00:00:00.000Z",
      sponsorId: 1,
    });
  });

  it.each([
    "",
    valid + "&sponsorId=2",
    valid + "&unexpected=true",
    "start=2026-02-30&end=2026-03-01&sponsorId=1",
    "start=2026-01-02&end=2026-01-01&sponsorId=1",
    "start=2026-01-01&end=2026-03-01&sponsorId=1",
    "start=2026-01-01&end=2026-01-02&sponsorId=-1",
    "start=2026-01-01&end=2026-01-02&sponsorId=1%20OR%201=1",
    "start=2026-01-01&end=2026-01-02&sponsorId=2147483648",
  ])("rejects invalid query: %s", (query) => {
    expect(() => parseAnalyticsQuery(new URLSearchParams(query))).toThrow();
  });
});
