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

describe("parseCourier boundaries", () => {
  it("60 chars valid", () => {
    expect(parseCourier("a".repeat(60))).not.toBeNull();
  });
  it("61 chars invalid", () => {
    expect(parseCourier("a".repeat(61))).toBeNull();
  });
  it("whitespace-only invalid", () => {
    expect(parseCourier("   ")).toBeNull();
  });
  it("unicode invalid", () => {
    expect(parseCourier("café")).toBeNull();
  });
  it("newline invalid", () => {
    expect(parseCourier("a\nb")).toBeNull();
  });
  it("<script> invalid", () => {
    expect(parseCourier("<script>")).toBeNull();
  });
});

describe("parseTrackingNumber boundaries", () => {
  it("100 chars valid", () => {
    expect(parseTrackingNumber("a".repeat(100))).not.toBeNull();
  });
  it("101 chars invalid", () => {
    expect(parseTrackingNumber("a".repeat(101))).toBeNull();
  });
  it("whitespace-only invalid", () => {
    expect(parseTrackingNumber("   ")).toBeNull();
  });
  it("unicode invalid", () => {
    expect(parseTrackingNumber("café")).toBeNull();
  });
  it("newline invalid", () => {
    expect(parseTrackingNumber("a\nb")).toBeNull();
  });
  it("<script> invalid", () => {
    expect(parseTrackingNumber("<script>")).toBeNull();
  });
});