import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { sendEmail } from "@/lib/email";

describe("sendEmail", () => {
  beforeEach(() => {
    process.env.BREVO_API_KEY = "test-key";
    process.env.BREVO_SENDER_EMAIL = "sender@example.com";
  });
  afterEach(() => {
    delete process.env.BREVO_API_KEY;
    delete process.env.BREVO_SENDER_EMAIL;
    vi.unstubAllGlobals();
  });

  it("returns true on 2xx", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200 }));
    const ok = await sendEmail({ to: "a@b.com", subject: "s", html: "h", text: "t" });
    expect(ok).toBe(true);
  });

  it("returns false on non-2xx", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 400 }));
    const ok = await sendEmail({ to: "a@b.com", subject: "s", html: "h", text: "t" });
    expect(ok).toBe(false);
  });

  it("returns false on network error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("net")));
    const ok = await sendEmail({ to: "a@b.com", subject: "s", html: "h", text: "t" });
    expect(ok).toBe(false);
  });

  it("returns false and does not call fetch when env missing", async () => {
    delete process.env.BREVO_API_KEY;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const ok = await sendEmail({ to: "a@b.com", subject: "s", html: "h", text: "t" });
    expect(ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects CRLF in to and does not call fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const ok = await sendEmail({ to: "a@b.com\r\nX", subject: "s", html: "h", text: "t" });
    expect(ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});