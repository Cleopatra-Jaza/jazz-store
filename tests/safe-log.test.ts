import { describe, it, expect, vi, afterEach } from "vitest";
import { logSafeError } from "@/lib/safe-log";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("logSafeError", () => {
  it("does not log an Error message containing a phone and email", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = new Error("call 555-123-4567 or email jane@example.com");
    logSafeError("shipped email failed", err);
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).not.toContain("555-123-4567");
    expect(logged).not.toContain("jane@example.com");
    expect(spy).toHaveBeenCalledWith("shipped email failed", "Error");
  });

  it("logs a safe Prisma-like code", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = Object.assign(new Error("unique constraint"), {
      name: "PrismaClientKnownRequestError",
      code: "P2002",
    });
    logSafeError("createPromo failed", err);
    expect(spy).toHaveBeenCalledWith(
      "createPromo failed",
      "PrismaClientKnownRequestError",
      "P2002"
    );
  });

  it("handles non-Error input", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logSafeError("placeOrder failed", 42);
    expect(spy).toHaveBeenCalledWith("placeOrder failed");
  });

  it("handles string input", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logSafeError("placeOrder failed", "boom");
    expect(spy).toHaveBeenCalledWith("placeOrder failed");
  });

  it("does not log a huge object message", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = { message: "x".repeat(100000) };
    logSafeError("placeOrder failed", err);
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).not.toContain("xxxxxxxxxx");
    expect(spy).toHaveBeenCalledWith("placeOrder failed");
  });

  it("drops a code with unsafe characters", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const err = Object.assign(new Error("bad"), { code: "P2002; DROP TABLE" });
    logSafeError("createRefund failed", err);
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).not.toContain("DROP TABLE");
    expect(spy).toHaveBeenCalledWith("createRefund failed", "Error");
  });
});