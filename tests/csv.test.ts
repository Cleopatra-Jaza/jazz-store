import { describe, it, expect } from "vitest";
import { toCsvField, toCsvNumber } from "@/lib/csv";

describe("toCsvField", () => {
  it("plain", () => {
    expect(toCsvField("hello")).toBe("hello");
  });
  it("comma", () => {
    expect(toCsvField("a,b")).toBe('"a,b"');
  });
  it("quote", () => {
    expect(toCsvField('a"b')).toBe('"a""b"');
  });
  it("newline", () => {
    expect(toCsvField("a\nb")).toBe('"a\nb"');
  });
  it("unicode", () => {
    expect(toCsvField("café")).toBe("café");
  });
  it("formula injection", () => {
    expect(toCsvField("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(toCsvField("+1")).toBe("'+1");
    expect(toCsvField("-1")).toBe("'-1");
    expect(toCsvField("@SUM")).toBe("'@SUM");
    expect(toCsvField("\tfoo")).toBe("'\tfoo");
    expect(toCsvField("\rfoo")).toBe('"\'\rfoo"');
  });
  it("null/undefined", () => {
    expect(toCsvField(null)).toBe("");
    expect(toCsvField(undefined)).toBe("");
  });
  it("number", () => {
    expect(toCsvField(42)).toBe("42");
  });
});

describe("toCsvNumber", () => {
  it("negative numeric string is unchanged", () => {
    expect(toCsvNumber("-500")).toBe("-500");
  });
  it("negative numeric string via toCsvField gets the prefix", () => {
    expect(toCsvField("-500")).toBe("'-500");
  });
  it("formula string falls back and is prefixed", () => {
    expect(toCsvNumber("=1+1")).toBe("'=1+1");
  });
  it("non-numeric text is safe", () => {
    expect(toCsvNumber("abc")).toBe("abc");
  });
});