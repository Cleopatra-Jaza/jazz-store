import { describe, it, expect } from "vitest";
import { normalizeCode, computeDiscountCents, isPromoUsable } from "@/lib/promo";

describe("normalizeCode", () => {
  it("normalizes", () => {
    expect(normalizeCode("  abc123  ")).toBe("ABC123");
  });
  it("rejects invalid", () => {
    expect(normalizeCode("ab")).toBeNull();
    expect(normalizeCode("has space")).toBeNull();
    expect(normalizeCode("a".repeat(33))).toBeNull();
  });
});

describe("computeDiscountCents", () => {
  it("percent", () => {
    expect(computeDiscountCents("PERCENT", "10", 10000)).toBe(1000);
  });
  it("fixed", () => {
    expect(computeDiscountCents("FIXED", "5.00", 10000)).toBe(500);
  });
  it("cap at subtotal", () => {
    expect(computeDiscountCents("FIXED", "200.00", 10000)).toBe(10000);
  });
  it("percent rounding down", () => {
    expect(computeDiscountCents("PERCENT", "33.33", 1000)).toBe(333);
  });
});

describe("isPromoUsable", () => {
  const base = {
    active: true,
    expiresAt: null,
    maxUses: null,
    usedCount: 0,
    minSubtotal: "0",
    type: "PERCENT" as const,
    value: "10",
  };
  it("usable", () => {
    expect(isPromoUsable(base, 5000, new Date())).toBe(true);
  });
  it("inactive", () => {
    expect(isPromoUsable({ ...base, active: false }, 5000)).toBe(false);
  });
  it("expired", () => {
    expect(isPromoUsable({ ...base, expiresAt: new Date(Date.now() - 1000) }, 5000)).toBe(false);
  });
  it("maxUses reached", () => {
    expect(isPromoUsable({ ...base, maxUses: 1, usedCount: 1 }, 5000)).toBe(false);
  });
  it("min subtotal", () => {
    expect(isPromoUsable({ ...base, minSubtotal: "100.00" }, 5000)).toBe(false);
    expect(isPromoUsable({ ...base, minSubtotal: "100.00" }, 10000)).toBe(true);
  });
});