export const ALLOWED_IMAGE_HOSTS: readonly string[] = [];

export function isAllowedImageUrl(value: string): boolean {
  if (!value || typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) {
    // Public-path rule: relative path under /public, no traversal, no query/hash.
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
  return ALLOWED_IMAGE_HOSTS.includes(url.hostname);
}

export function imageRemotePatterns(): { protocol: "https"; hostname: string }[] {
  return ALLOWED_IMAGE_HOSTS.map((hostname) => ({
    protocol: "https" as const,
    hostname,
  }));
}