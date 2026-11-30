import { describe, it, expect } from "vitest";
import { canCustomerCancel, isValidPublicToken } from "@/lib/customer-cancel";

describe("canCustomerCancel", () => {
  it("true only for PENDING", () => {
    expect(canCustomerCancel("PENDING")).toBe(true);
  });
  for (const s of ["CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"]) {
    it(`false for ${s}`, () => {
      expect(canCustomerCancel(s)).toBe(false);
    });
  }
  it("false for unknown", () => {
    expect(canCustomerCancel("FOO")).toBe(false);
    expect(canCustomerCancel("")).toBe(false);
    expect(canCustomerCancel("constructor")).toBe(false);
    expect(canCustomerCancel("__proto__")).toBe(false);
  });
});

describe("isValidPublicToken", () => {
  it("accepts valid UUID v4", () => {
    expect(isValidPublicToken("123e4567-e89b-42d3-a456-426614174000")).toBe(true);
  });
  it("rejects invalid", () => {
    expect(isValidPublicToken("")).toBe(false);
    expect(isValidPublicToken("not-a-uuid")).toBe(false);
    expect(isValidPublicToken("123e4567-e89b-12d3-a456-426614174000")).toBe(false);
    expect(isValidPublicToken("constructor")).toBe(false);
    expect(isValidPublicToken("__proto__")).toBe(false);
  });
});