import { describe, expect, it } from "vitest";
import { decodeFavoriteIds } from "./favorites-store";

describe("stored favorite validation", () => {
  it("accepts positive numeric IDs and removes duplicates", () => {
    expect(decodeFavoriteIds("[1,2,1]")).toEqual([1, 2]);
  });

  it.each([null, "", "{broken", "null", "{}", '"unexpected"'])(
    "handles absent or malformed storage: %s",
    (raw) => {
      expect(decodeFavoriteIds(raw)).toEqual([]);
    },
  );

  it.each([0, -1, 1.5, "1", null, Number.MAX_SAFE_INTEGER + 1])(
    "rejects an invalid stored ID: %s",
    (value) => {
      expect(decodeFavoriteIds(JSON.stringify([value]))).toEqual([]);
    },
  );

  it("bounds the number of stored IDs", () => {
    expect(decodeFavoriteIds(JSON.stringify(
      Array.from({ length: 1001 }, (_, index) => index + 1),
    ))).toEqual([]);
  });

  it("bounds the input size before parsing", () => {
    expect(decodeFavoriteIds(" ".repeat(20001))).toEqual([]);
  });
});
