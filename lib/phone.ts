export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (/^947\d{8}$/.test(digits)) return "0" + digits.slice(2);
  if (/^07\d{8}$/.test(digits)) return digits;
  if (/^7\d{8}$/.test(digits)) return "0" + digits;
  return null;
}
