import { createHmac, timingSafeEqual } from "crypto";
import { connection } from "next/server";
import { cookies, headers } from "next/headers";

const COOKIE = "jazz-admin";
const MAX_AGE = 60 * 60 * 2; // 2 hours

function getPassword(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  return pw && pw.length >= 8 ? pw : null;
}

export function sign(expiresAt: number, pw: string): string {
  return createHmac("sha256", pw)
    .update(`jazz-admin-session:${expiresAt}`)
    .digest("hex");
}

export function passwordMatches(input: string): boolean {
  const pw = getPassword();
  if (!pw) return false;
  const a = createHmac("sha256", "cmp").update(input).digest();
  const b = createHmac("sha256", "cmp").update(pw).digest();
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function setAdminCookie(): Promise<void> {
  const pw = getPassword();
  if (!pw) return;
  const expiresAt = Date.now() + MAX_AGE * 1000;
  const token = `${expiresAt}.${sign(expiresAt, pw)}`;
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: MAX_AGE,
  });
}

export async function clearAdminCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  await connection();
  const pw = getPassword();
  if (!pw) return false;
  const jar = await cookies();
  const value = jar.get(COOKIE)?.value;
  if (!value) return false;

  const dot = value.indexOf(".");
  if (dot <= 0) return false;
  const expiresRaw = value.slice(0, dot);
  const signature = value.slice(dot + 1);
  const expiresAt = Number(expiresRaw);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return false;

  const expected = sign(expiresAt, pw);
  const a = Buffer.from(signature, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return h.get("x-real-ip")?.trim() || "unknown";
}
