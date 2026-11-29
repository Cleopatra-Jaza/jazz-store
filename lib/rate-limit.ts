// In-memory, best-effort rate limiter. State is per serverless instance and is
// NOT shared across instances, so limits are advisory under serverless scale.

type Entry = { count: number; resetAt: number };

const store = new Map<string, Entry>();
let lastCleanup = 0;

function cleanup(now: number) {
  if (now - lastCleanup < 60_000) return;
  lastCleanup = now;
  for (const [key, entry] of store) {
    if (entry.resetAt <= now) store.delete(key);
  }
}

export function isLimited(key: string, limit: number): boolean {
  const now = Date.now();
  cleanup(now);
  const entry = store.get(key);
  return !!entry && entry.resetAt > now && entry.count >= limit;
}

export function recordFailure(key: string, windowMs: number): void {
  const now = Date.now();
  cleanup(now);
  const entry = store.get(key);
  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  entry.count += 1;
}

export function clearLimit(key: string): void {
  store.delete(key);
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();
  cleanup(now);
  const entry = store.get(key);
  if (!entry || entry.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterMs: 0 };
  }
  if (entry.count >= limit) {
    return { allowed: false, retryAfterMs: entry.resetAt - now };
  }
  entry.count += 1;
  return { allowed: true, retryAfterMs: 0 };
}
