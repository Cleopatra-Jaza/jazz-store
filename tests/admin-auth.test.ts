import { describe, it, expect, beforeEach, vi } from "vitest";
import { sign, passwordMatches, isAdmin } from "@/lib/admin-auth";

const { cookieState } = vi.hoisted(() => ({
  cookieState: { value: undefined as string | undefined },
}));

vi.mock("next/server", () => ({
  connection: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue({
    get: (name: string) =>
      cookieState.value ? { name, value: cookieState.value } : undefined,
    set: () => {},
    delete: () => {},
  }),
  headers: vi.fn().mockResolvedValue({
    get: () => null,
  }),
}));

describe("admin-auth", () => {
  beforeEach(() => {
    cookieState.value = undefined;
    process.env.ADMIN_PASSWORD = "test-secret-12345678";
  });

  it("passwordMatches returns true for correct password", () => {
    expect(passwordMatches("test-secret-12345678")).toBe(true);
  });

  it("passwordMatches returns false for wrong password", () => {
    expect(passwordMatches("wrong-password")).toBe(false);
  });

  it("isAdmin returns false when no cookie", async () => {
    expect(await isAdmin()).toBe(false);
  });

  it("isAdmin returns true for valid token", async () => {
    const pw = process.env.ADMIN_PASSWORD!;
    const expiresAt = Date.now() + 60_000;
    const token = `${expiresAt}.${sign(expiresAt, pw)}`;
    cookieState.value = token;
    expect(await isAdmin()).toBe(true);
  });

  it("isAdmin returns false for tampered signature", async () => {
    const expiresAt = Date.now() + 60_000;
    const token = `${expiresAt}.${"0".repeat(64)}`;
    cookieState.value = token;
    expect(await isAdmin()).toBe(false);
  });

  it("isAdmin returns false for expired token", async () => {
    const pw = process.env.ADMIN_PASSWORD!;
    const expiresAt = Date.now() - 1000;
    const token = `${expiresAt}.${sign(expiresAt, pw)}`;
    cookieState.value = token;
    expect(await isAdmin()).toBe(false);
  });

  it("isAdmin returns false for malformed token", async () => {
    cookieState.value = "garbage";
    expect(await isAdmin()).toBe(false);
  });

  it("isAdmin returns false when ADMIN_PASSWORD unset", async () => {
    delete process.env.ADMIN_PASSWORD;
    expect(await isAdmin()).toBe(false);
  });
});