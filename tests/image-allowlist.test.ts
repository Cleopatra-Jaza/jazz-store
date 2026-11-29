import { describe, it, expect } from "vitest";
import { isAllowedImageUrl } from "@/lib/image-allowlist";

describe("isAllowedImageUrl", () => {
  it("allows relative public path", () => {
    expect(isAllowedImageUrl("/images/products/foo.jpg")).toBe(true);
  });

  it("rejects path traversal", () => {
    expect(isAllowedImageUrl("/images/../secret")).toBe(false);
  });

  it("rejects query/hash", () => {
    expect(isAllowedImageUrl("/images/foo.jpg?x=1")).toBe(false);
    expect(isAllowedImageUrl("/images/foo.jpg#frag")).toBe(false);
  });

  it("rejects javascript: URL", () => {
    expect(isAllowedImageUrl("javascript:alert(1)")).toBe(false);
  });

  it("rejects external host not in allowlist", () => {
    expect(isAllowedImageUrl("https://example.com/img.jpg")).toBe(false);
  });

  it("rejects http", () => {
    expect(isAllowedImageUrl("http://example.com/img.jpg")).toBe(false);
  });

  it("rejects empty/invalid", () => {
    expect(isAllowedImageUrl("")).toBe(false);
    expect(isAllowedImageUrl("   ")).toBe(false);
  });

  it("rejects credentials in URL", () => {
    expect(isAllowedImageUrl("https://user:pass@example.com/img.jpg")).toBe(false);
  });
});