import { describe, it, expect } from "vitest";
import { allowedNextStatuses, canTransition } from "@/lib/order-status";

const STATUSES = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"];

const ALLOWED: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

describe("allowedNextStatuses", () => {
  for (const s of STATUSES) {
    it(`returns allowed next for ${s}`, () => {
      expect(allowedNextStatuses(s)).toEqual(ALLOWED[s]);
    });
  }
  it("returns [] for unknown status", () => {
    expect(allowedNextStatuses("FOO")).toEqual([]);
    expect(allowedNextStatuses("")).toEqual([]);
  });
});

describe("canTransition", () => {
  for (const from of STATUSES) {
    for (const to of STATUSES) {
      const expected = ALLOWED[from].includes(to);
      it(`${from} -> ${to} is ${expected}`, () => {
        expect(canTransition(from, to)).toBe(expected);
      });
    }
  }
  it("rejects unknown from", () => {
    expect(canTransition("FOO", "PENDING")).toBe(false);
  });
  it("rejects unknown to", () => {
    expect(canTransition("PENDING", "FOO")).toBe(false);
  });
  it("rejects same status", () => {
    for (const s of STATUSES) {
      expect(canTransition(s, s)).toBe(false);
    }
  });
});