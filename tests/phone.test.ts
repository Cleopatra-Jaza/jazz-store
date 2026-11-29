import { describe, it, expect } from "vitest";
import { normalizePhone } from "@/lib/phone";

describe("normalizePhone", () => {
  it("accepts 07XXXXXXXX", () => {
    expect(normalizePhone("0712345678")).toBe("0712345678");
  });

  it("accepts +94 7X... form", () => {
    expect(normalizePhone("+94712345678")).toBe("0712345678");
  });

  it("accepts 947XXXXXXXX", () => {
    expect(normalizePhone("94712345678")).toBe("0712345678");
  });

  it("accepts 7XXXXXXXX (no leading zero)", () => {
    expect(normalizePhone("712345678")).toBe("0712345678");
  });

  it("strips spaces and dashes", () => {
    expect(normalizePhone("071-234-5678")).toBe("0712345678");
    expect(normalizePhone("07 1234 5678")).toBe("0712345678");
  });

  it("rejects too short", () => {
    expect(normalizePhone("071234567")).toBeNull();
  });

  it("rejects too long", () => {
    expect(normalizePhone("07123456789")).toBeNull();
  });

  it("rejects letters", () => {
    expect(normalizePhone("07abcdefgh")).toBeNull();
  });

  it("rejects empty", () => {
    expect(normalizePhone("")).toBeNull();
  });

  it("rejects non-Sri-Lankan prefix", () => {
    expect(normalizePhone("0812345678")).toBeNull();
  });
});