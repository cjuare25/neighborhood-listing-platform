import { describe, expect, it } from "vitest";
import { parsePropertyQuery } from "./property-query";

describe("city and bedroom API filters", () => {
  it("accepts a city and supported bedroom minimum", () => {
    const result = parsePropertyQuery(new URLSearchParams({
      city: "Pasadena, CA",
      minBedrooms: "2",
    }));
    expect(result.city).toBe("Pasadena, CA");
    expect(result.minBedrooms).toBe(2);
  });

  it("trims surrounding city whitespace", () => {
    expect(parsePropertyQuery(new URLSearchParams({
      city: " Pasadena, CA ",
    })).city).toBe("Pasadena, CA");
  });

  it.each(["-1", "5", "1.5", "", "NaN", "0 OR 1=1"])(
    "rejects invalid bedroom minimum: %s",
    (minBedrooms) => {
      expect(() => parsePropertyQuery(
        new URLSearchParams({ minBedrooms }),
      )).toThrow();
    },
  );

  it("rejects an oversized city value", () => {
    expect(() => parsePropertyQuery(
      new URLSearchParams({ city: "x".repeat(101) }),
    )).toThrow();
  });

  it("rejects control characters in a city", () => {
    expect(() => parsePropertyQuery(
      new URLSearchParams({ city: "Pasadena\nCA" }),
    )).toThrow();
  });

  it("rejects repeated city parameters", () => {
    expect(() => parsePropertyQuery(
      new URLSearchParams("city=Pasadena&city=Los+Angeles"),
    )).toThrow();
  });
});

describe("city control-character boundaries", () => {
  it.each([0, 9, 10, 13, 31, 127])(
    "rejects character code %s",
    (code) => {
      const city = "Pasadena" + String.fromCharCode(code) + "CA";
      expect(() => parsePropertyQuery(
        new URLSearchParams({ city }),
      )).toThrow();
    },
  );
});
