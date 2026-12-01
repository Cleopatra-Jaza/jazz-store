import { describe, it, expect } from "vitest";
import { parseRefundAmount, toCents, fromCents, remainingCents } from "@/lib/refund";

describe("parseRefundAmount", () => {
  it("accepts valid", () => {
    expect(parseRefundAmount("1")).toBe(100);
    expect(parseRefundAmount("1.5")).toBe(150);
    expect(parseRefundAmount("1.50")).toBe(150);
    expect(parseRefundAmount("0.01")).toBe(1);
  });
  it("rejects invalid", () => {
    expect(parseRefundAmount("0")).toBeNull();
    expect(parseRefundAmount("0.00")).toBeNull();
    expect(parseRefundAmount("-5")).toBeNull();
    expect(parseRefundAmount("1.234")).toBeNull();
    expect(parseRefundAmount("1e3")).toBeNull();
    expect(parseRefundAmount(" 5")).toBeNull();
    expect(parseRefundAmount("5,000")).toBeNull();
    expect(parseRefundAmount("abc")).toBeNull();
    expect(parseRefundAmount("")).toBeNull();
  });
  it("handles rounding traps", () => {
    expect(parseRefundAmount("1999.99")).toBe(199999);
  });
  it("max length", () => {
    expect(parseRefundAmount("12345678.99")).toBe(1234567899);
    expect(parseRefundAmount("123456789.99")).toBeNull();
  });
});

describe("toCents/fromCents", () => {
  it("round trips", () => {
    expect(fromCents(123456)).toBe("1234.56");
    expect(toCents("1234.56")).toBe(123456);
  });
  it("fromCents pads", () => {
    expect(fromCents(5)).toBe("0.05");
  });
});

describe("remainingCents", () => {
  it("computes remaining", () => {
    expect(remainingCents("100.00", "30.00")).toBe(7000);
    expect(remainingCents("100.00", "100.00")).toBe(0);
    expect(remainingCents("100.00", "150.00")).toBe(0);
  });
  it("subtracts discount", () => {
    expect(remainingCents("50.00", "0.00", "10.00")).toBe(4000);
    expect(remainingCents("50.00", "40.00", "10.00")).toBe(0);
    expect(remainingCents("50.00", "0.00", "100.00")).toBe(0);
  });
  it("default discount keeps old behaviour", () => {
    expect(remainingCents("100.00", "30.00", "0")).toBe(7000);
  });
});