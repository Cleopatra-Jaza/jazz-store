export const ALLOWED_SIZES = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "One Size",
] as const;

export type AllowedSize = (typeof ALLOWED_SIZES)[number];

export function isAllowedSize(value: string): value is AllowedSize {
  return (ALLOWED_SIZES as readonly string[]).includes(value);
}