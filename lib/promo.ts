export type PromoType = "PERCENT" | "FIXED";

export interface PromoInput {
  active: boolean;
  expiresAt: Date | string | null;
  maxUses: number | null;
  usedCount: number;
  minSubtotal: string | number;
  type: PromoType;
  value: string | number;
}

export function normalizeCode(input: string): string | null {
  const s = String(input ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(s)) return null;
  return s;
}

export function toCents(value: string | number): number {
  return Math.round(Number(value) * 100);
}

export function computeDiscountCents(
  type: PromoType,
  value: string | number,
  subtotalCents: number
): number {
  const valueCents = toCents(value);
  if (subtotalCents <= 0) return 0;
  let discount = 0;
  if (type === "PERCENT") {
    discount = Math.floor((subtotalCents * valueCents) / 10000);
  } else {
    discount = valueCents;
  }
  if (discount < 0) discount = 0;
  if (discount > subtotalCents) discount = subtotalCents;
  return discount;
}

export function isPromoUsable(
  promo: PromoInput,
  subtotalCents: number,
  now: Date = new Date()
): boolean {
  if (!promo.active) return false;
  if (promo.expiresAt) {
    const exp = promo.expiresAt instanceof Date ? promo.expiresAt : new Date(promo.expiresAt);
    if (exp.getTime() <= now.getTime()) return false;
  }
  if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) return false;
  const minCents = toCents(promo.minSubtotal);
  if (subtotalCents < minCents) return false;
  return true;
}