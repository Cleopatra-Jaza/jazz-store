function readSupabaseConfig(): { host: string; bucket: string; url: string } | null {
  try {
    const rawUrl = process.env.SUPABASE_URL;
    if (!rawUrl) return null;
    const url = new URL(rawUrl);
    if (url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    const bucket = (process.env.SUPABASE_STORAGE_BUCKET || "product-images").trim();
    if (!bucket || !/^[A-Za-z0-9._-]+$/.test(bucket)) return null;
    return { host: url.hostname, bucket, url: url.origin };
  } catch {
    return null;
  }
}

export const ALLOWED_IMAGE_HOSTS: readonly string[] = [];

export function isAllowedImageUrl(value: string): boolean {
  if (!value || typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) {
    if (trimmed.includes("..") || trimmed.includes("?") || trimmed.includes("#")) {
      return false;
    }
    return /^\/[A-Za-z0-9._\-/]+$/.test(trimmed);
  }
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  if (url.search || url.hash) return false;

  const cfg = readSupabaseConfig();
  if (cfg && url.hostname === cfg.host) {
    const prefix = `/storage/v1/object/public/${cfg.bucket}/`;
    if (url.pathname.startsWith(prefix) && url.pathname.length > prefix.length) {
      // no traversal segments
      if (url.pathname.includes("..")) return false;
      return true;
    }
  }

  return ALLOWED_IMAGE_HOSTS.includes(url.hostname);
}

export function imageRemotePatterns(): { protocol: "https"; hostname: string; pathname?: string }[] {
  const patterns: { protocol: "https"; hostname: string; pathname?: string }[] = ALLOWED_IMAGE_HOSTS.map(
    (hostname) => ({ protocol: "https" as const, hostname })
  );
  const cfg = readSupabaseConfig();
  if (cfg) {
    patterns.push({
      protocol: "https",
      hostname: cfg.host,
      pathname: `/storage/v1/object/public/${cfg.bucket}/**`,
    });
  }
  return patterns;
}