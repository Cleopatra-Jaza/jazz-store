export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export function allowedNextStatuses(current: string): OrderStatus[] {
  if (!Object.prototype.hasOwnProperty.call(TRANSITIONS, current)) return [];
  return TRANSITIONS[current as OrderStatus];
}

export function canTransition(from: string, to: string): boolean {
  if (!Object.prototype.hasOwnProperty.call(TRANSITIONS, from)) return false;
  return TRANSITIONS[from as OrderStatus].includes(to as OrderStatus);
}