export function logSafeError(label: string, err: unknown): void {
  const parts: string[] = [label];
  if (err instanceof Error) {
    parts.push(err.name);
  }
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === "string" && /^[A-Z0-9_]{1,20}$/.test(code)) {
      parts.push(code);
    }
  }
  console.error(...parts);
}