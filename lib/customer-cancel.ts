export function canCustomerCancel(status: string): boolean {
  return status === "PENDING";
}

export function isValidPublicToken(input: string): boolean {
  if (typeof input !== "string") return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    input
  );
}