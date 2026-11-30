import { describe, it, expect } from "vitest";
import {
  startOfTodayColombo,
  startOfDaysAgoColombo,
  startOf7DaysAgoColombo,
  startOf30DaysAgoColombo,
} from "@/lib/date-ranges";

describe("startOfTodayColombo", () => {
  it("18:29:59Z on 29 Nov is still 29 Nov in Colombo", () => {
    const now = new Date("2026-11-29T18:29:59Z");
    expect(startOfTodayColombo(now).toISOString()).toBe("2026-11-28T18:30:00.000Z");
  });
  it("18:30:00Z on 29 Nov is 30 Nov in Colombo", () => {
    const now = new Date("2026-11-29T18:30:00Z");
    expect(startOfTodayColombo(now).toISOString()).toBe("2026-11-29T18:30:00.000Z");
  });
  it("handles year boundary", () => {
    const now = new Date("2026-12-31T19:00:00Z");
    expect(startOfTodayColombo(now).toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });
  it("handles 31 Dec 18:29 -> 30 Dec start", () => {
    const now = new Date("2026-12-31T18:29:59Z");
    expect(startOfTodayColombo(now).toISOString()).toBe("2026-12-30T18:30:00.000Z");
  });
});

describe("startOfDaysAgoColombo", () => {
  it("7 days ago start", () => {
    const now = new Date("2026-11-29T18:30:00Z");
    expect(startOf7DaysAgoColombo(now).toISOString()).toBe("2026-11-22T18:30:00.000Z");
    expect(startOfDaysAgoColombo(now, 7).toISOString()).toBe("2026-11-22T18:30:00.000Z");
  });
  it("30 days ago start", () => {
    const now = new Date("2026-11-29T18:30:00Z");
    expect(startOf30DaysAgoColombo(now).toISOString()).toBe("2026-10-30T18:30:00.000Z");
  });
});