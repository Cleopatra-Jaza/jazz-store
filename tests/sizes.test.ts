import { describe, it, expect } from "vitest";
import { isAllowedSize, ALLOWED_SIZES } from "@/lib/sizes";

describe("isAllowedSize", () => {
  it("accepts allowed sizes", () => {
    for (const s of ALLOWED_SIZES) {
      expect(isAllowedSize(s)).toBe(true);
    }
  });

  it("rejects unknown", () => {
    expect(isAllowedSize("XXL2")).toBe(false);
    expect(isAllowedSize("")).toBe(false);
    expect(isAllowedSize("m")).toBe(false);
  });
});