export function parseRefundAmount(input: string): number | null {
  const s = String(input ?? "");
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(s)) return null;
  const cents = toCents(s);
  if (cents === null) return null;
  if (cents <= 0) return null;
  return cents;
}

export function toCents(decimalString: string): number | null {
  const s = String(decimalString ?? "");
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const fracPadded = (frac + "00").slice(0, 2);
  const cents = Number(whole) * 100 + Number(fracPadded);
  if (!Number.isSafeInteger(cents)) return null;
  return cents;
}

export function fromCents(cents: number): string {
  const c = Math.trunc(cents);
  const whole = Math.floor(Math.abs(c) / 100);
  const frac = Math.abs(c) % 100;
  const sign = c < 0 ? "-" : "";
  return `${sign}${whole}.${String(frac).padStart(2, "0")}`;
}

export function remainingCents(subtotalStr: string, refundedStr: string): number {
  const sub = toCents(subtotalStr);
  const ref = toCents(refundedStr);
  if (sub === null || ref === null) return 0;
  const rem = sub - ref;
  return rem < 0 ? 0 : rem;
}
