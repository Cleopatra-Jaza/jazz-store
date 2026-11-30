export function parseCourier(input: string): string | null {
  const s = String(input ?? "").trim();
  if (s.length < 1 || s.length > 60) return null;
  if (!/^[A-Za-z0-9 &'.,-]+$/.test(s)) return null;
  if (/[<>`"]/.test(s)) return null;
  return s;
}

export function parseTrackingNumber(input: string): string | null {
  const s = String(input ?? "").trim();
  if (s.length < 1 || s.length > 100) return null;
  if (!/^[A-Za-z0-9_.\-/]+$/.test(s)) return null;
  if (/[<>`"]/.test(s)) return null;
  return s;
}