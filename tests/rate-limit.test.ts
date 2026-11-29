import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  isLimited,
  recordFailure,
  clearLimit,
  checkRateLimit,
} from "@/lib/rate-limit";

describe("rate limiter", () => {
  const key = "test-key";
  beforeEach(() => {
    vi.useFakeTimers();
    clearLimit(key);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  describe("checkRateLimit", () => {
    it("allows first request", () => {
      const res = checkRateLimit(key, 3, 1000);
      expect(res.allowed).toBe(true);
      expect(res.retryAfterMs).toBe(0);
    });

    it("allows up to the limit", () => {
      expect(checkRateLimit(key, 3, 1000).allowed).toBe(true);
      expect(checkRateLimit(key, 3, 1000).allowed).toBe(true);
      expect(checkRateLimit(key, 3, 1000).allowed).toBe(true);
    });

    it("blocks after the limit", () => {
      checkRateLimit(key, 3, 1000);
      checkRateLimit(key, 3, 1000);
      checkRateLimit(key, 3, 1000);
      const res = checkRateLimit(key, 3, 1000);
      expect(res.allowed).toBe(false);
      expect(res.retryAfterMs).toBeGreaterThan(0);
    });

    it("resets after the window", () => {
      checkRateLimit(key, 3, 1000);
      checkRateLimit(key, 3, 1000);
      checkRateLimit(key, 3, 1000);
      vi.advanceTimersByTime(1001);
      const res = checkRateLimit(key, 3, 1000);
      expect(res.allowed).toBe(true);
    });
  });

  describe("isLimited", () => {
    it("returns false before any failures", () => {
      expect(isLimited(key, 3)).toBe(false);
    });

    it("returns true after reaching limit via recordFailure", () => {
      recordFailure(key, 1000);
      recordFailure(key, 1000);
      recordFailure(key, 1000);
      expect(isLimited(key, 3)).toBe(true);
    });
  });

  describe("clearLimit", () => {
    it("clears state", () => {
      checkRateLimit(key, 1, 1000);
      checkRateLimit(key, 1, 1000);
      clearLimit(key);
      expect(checkRateLimit(key, 1, 1000).allowed).toBe(true);
    });
  });
});