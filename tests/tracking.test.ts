import { describe, it, expect } from "vitest";
import { parseCourier, parseTrackingNumber } from "@/lib/tracking";

describe("parseCourier", () => {
  it("accepts valid", () => {
    expect(parseCourier("DHL")).toBe("DHL");
    expect(parseCourier("Speed Post")).toBe("Speed Post");
    expect(parseCourier("A & B")).toBe("A & B");
  });
  it("rejects invalid", () => {
    expect(parseCourier("")).toBeNull();
    expect(parseCourier("   ")).toBeNull();
    expect(parseCourier("<script>")).toBeNull();
    expect(parseCourier("a".repeat(61))).toBeNull();
  });
});

describe("parseTrackingNumber", () => {
  it("accepts valid", () => {
    expect(parseTrackingNumber("ABC-123")).toBe("ABC-123");
    expect(parseTrackingNumber("TRK_999.1")).toBe("TRK_999.1");
  });
  it("rejects invalid", () => {
    expect(parseTrackingNumber("")).toBeNull();
    expect(parseTrackingNumber("has space")).toBeNull();
    expect(parseTrackingNumber("<img>")).toBeNull();
    expect(parseTrackingNumber("a".repeat(101))).toBeNull();
  });
});