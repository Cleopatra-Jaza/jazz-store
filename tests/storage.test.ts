import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { uploadProductImage } from "@/lib/storage";

describe("uploadProductImage", () => {
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const originalBucket = process.env.SUPABASE_STORAGE_BUCKET;

  beforeEach(() => {
    process.env.SUPABASE_URL = "https://abc.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "secret-key";
    process.env.SUPABASE_STORAGE_BUCKET = "product-images";
  });
  afterEach(() => {
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
    if (originalBucket === undefined) delete process.env.SUPABASE_STORAGE_BUCKET;
    else process.env.SUPABASE_STORAGE_BUCKET = originalBucket;
    vi.unstubAllGlobals();
  });

  it("returns public URL on success", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200 }));
    const url = await uploadProductImage(new Uint8Array([1, 2, 3]), "image/png", "png");
    expect(url).toMatch(/^https:\/\/abc\.supabase\.co\/storage\/v1\/object\/public\/product-images\/.+\.png$/);
  });

  it("returns null on non-2xx", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 400 }));
    const url = await uploadProductImage(new Uint8Array([1, 2, 3]), "image/png", "png");
    expect(url).toBeNull();
  });

  it("returns null on network error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("net")));
    const url = await uploadProductImage(new Uint8Array([1, 2, 3]), "image/png", "png");
    expect(url).toBeNull();
  });

  it("returns null and does not call fetch when env missing", async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const url = await uploadProductImage(new Uint8Array([1, 2, 3]), "image/png", "png");
    expect(url).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends sniffed mime as Content-Type", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal("fetch", fetchMock);
    await uploadProductImage(new Uint8Array([1, 2, 3]), "image/webp", "webp");
    const init = fetchMock.mock.calls[0][1];
    expect(init.headers["Content-Type"]).toBe("image/webp");
  });
});