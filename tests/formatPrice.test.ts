import { describe, it, expect } from "vitest";
import { formatPrice } from "@/data/products";

describe("formatPrice", () => {
  it("formats whole numbers with thousands separators", () => {
    expect(formatPrice(10500)).toBe("Rs. 10,500");
  });

  it("formats zero", () => {
    expect(formatPrice(0)).toBe("Rs. 0");
  });

  it("formats small numbers without separator", () => {
    expect(formatPrice(42)).toBe("Rs. 42");
  });

  it("preserves decimal places as given", () => {
    expect(formatPrice(1234.5)).toBe("Rs. 1,234.5");
  });

  it("formats large numbers", () => {
    expect(formatPrice(1000000)).toBe("Rs. 1,000,000");
  });
});