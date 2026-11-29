import { describe, it, expect } from "vitest";
import { slugify } from "@/lib/slug";

describe("slugify", () => {
  it("lowercases and trims", () => {
    expect(slugify("  Hello World  ")).toBe("hello-world");
  });

  it("replaces non-alphanumeric with single hyphen", () => {
    expect(slugify("Apex---Oversized   Tee")).toBe("apex-oversized-tee");
  });

  it("strips leading/trailing hyphens", () => {
    expect(slugify("---foo---")).toBe("foo");
  });

  it("handles empty string", () => {
    expect(slugify("")).toBe("");
  });

  it("collapses consecutive hyphens", () => {
    expect(slugify("a--b")).toBe("a-b");
  });

  it("keeps digits", () => {
    expect(slugify("Product 2")).toBe("product-2");
  });
});