import { describe, it, expect, afterEach } from "vitest";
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
describe("supabase upload urls", () => {
  const originalUrl = process.env.SUPABASE_URL;
  const originalBucket = process.env.SUPABASE_STORAGE_BUCKET;
  afterEach(() => {
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalBucket === undefined) delete process.env.SUPABASE_STORAGE_BUCKET;
    else process.env.SUPABASE_STORAGE_BUCKET = originalBucket;
  });

  it("env missing -> external host rejected", () => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_STORAGE_BUCKET;
    expect(isAllowedImageUrl("https://abc.supabase.co/storage/v1/object/public/product-images/x.jpg")).toBe(false);
  });

  it("env invalid -> rejected", () => {
    process.env.SUPABASE_URL = "not a url";
    expect(isAllowedImageUrl("https://abc.supabase.co/storage/v1/object/public/product-images/x.jpg")).toBe(false);
  });

  it("valid upload url accepted", () => {
    process.env.SUPABASE_URL = "https://abc.supabase.co";
    process.env.SUPABASE_STORAGE_BUCKET = "product-images";
    expect(isAllowedImageUrl("https://abc.supabase.co/storage/v1/object/public/product-images/x.jpg")).toBe(true);
  });

  it("wrong host rejected", () => {
    process.env.SUPABASE_URL = "https://abc.supabase.co";
    process.env.SUPABASE_STORAGE_BUCKET = "product-images";
    expect(isAllowedImageUrl("https://evil.com/storage/v1/object/public/product-images/x.jpg")).toBe(false);
  });

  it("wrong bucket path rejected", () => {
    process.env.SUPABASE_URL = "https://abc.supabase.co";
    process.env.SUPABASE_STORAGE_BUCKET = "product-images";
    expect(isAllowedImageUrl("https://abc.supabase.co/storage/v1/object/public/other-bucket/x.jpg")).toBe(false);
  });

  it("http scheme rejected", () => {
    process.env.SUPABASE_URL = "https://abc.supabase.co";
    process.env.SUPABASE_STORAGE_BUCKET = "product-images";
    expect(isAllowedImageUrl("http://abc.supabase.co/storage/v1/object/public/product-images/x.jpg")).toBe(false);
  });

  it("extra query rejected", () => {
    process.env.SUPABASE_URL = "https://abc.supabase.co";
    process.env.SUPABASE_STORAGE_BUCKET = "product-images";
    expect(isAllowedImageUrl("https://abc.supabase.co/storage/v1/object/public/product-images/x.jpg?q=1")).toBe(false);
  });

  it("path traversal rejected", () => {
    process.env.SUPABASE_URL = "https://abc.supabase.co";
    process.env.SUPABASE_STORAGE_BUCKET = "product-images";
    expect(isAllowedImageUrl("https://abc.supabase.co/storage/v1/object/public/product-images/../secret")).toBe(false);
  });

  it("credentials in URL rejected", () => {
    process.env.SUPABASE_URL = "https://abc.supabase.co";
    process.env.SUPABASE_STORAGE_BUCKET = "product-images";
    expect(isAllowedImageUrl("https://user:pass@abc.supabase.co/storage/v1/object/public/product-images/x.jpg")).toBe(false);
  });

  it("javascript: URL rejected", () => {
    process.env.SUPABASE_URL = "https://abc.supabase.co";
    process.env.SUPABASE_STORAGE_BUCKET = "product-images";
    expect(isAllowedImageUrl("javascript:alert(1)")).toBe(false);
  });
});
