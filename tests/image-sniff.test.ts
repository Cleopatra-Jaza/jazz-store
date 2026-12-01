import { describe, it, expect } from "vitest";
import { sniffImage, MAX_IMAGE_BYTES } from "@/lib/image-sniff";

describe("sniffImage", () => {
  it("jpeg", () => {
    const b = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]);
    expect(sniffImage(b)?.mime).toBe("image/jpeg");
    expect(sniffImage(b)?.ext).toBe("jpg");
  });
  it("png", () => {
    const b = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    expect(sniffImage(b)?.mime).toBe("image/png");
  });
  it("webp", () => {
    const b = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
    expect(sniffImage(b)?.mime).toBe("image/webp");
  });
  it("rejects svg", () => {
    const b = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>");
    expect(sniffImage(b)).toBeNull();
  });
  it("rejects html", () => {
    const b = new TextEncoder().encode("<html></html>");
    expect(sniffImage(b)).toBeNull();
  });
  it("rejects gif", () => {
    const b = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
    expect(sniffImage(b)).toBeNull();
  });
  it("rejects empty", () => {
    expect(sniffImage(new Uint8Array([]))).toBeNull();
  });
  it("rejects 3-byte input", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff]))).toBeNull();
  });
  it("rejects RIFF without WEBP", () => {
    const b = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45]);
    expect(sniffImage(b)).toBeNull();
  });
  it("rejects PNG with wrong tail", () => {
    const b = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0b, 0x00]);
    expect(sniffImage(b)).toBeNull();
  });
  it("MAX_IMAGE_BYTES is 2MB", () => {
    expect(MAX_IMAGE_BYTES).toBe(2 * 1024 * 1024);
  });
});