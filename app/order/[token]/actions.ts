"use server";

import { prisma } from "@/lib/prisma";
import { logSafeError } from "@/lib/safe-log";
import { getClientIp } from "@/lib/admin-auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { canCustomerCancel, isValidPublicToken } from "@/lib/customer-cancel";
import { writeAuditLog } from "@/lib/audit";
import { revalidatePath } from "next/cache";

export async function cancelOrderByToken(
  _prevState: string | null,
  formData: FormData
): Promise<string | null> {
  const token = String(formData.get("token") ?? "").trim();
  if (!isValidPublicToken(token)) {
    return "Could not cancel this order.";
  }

  const ip = await getClientIp();
  const rl = checkRateLimit(`cancel:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return "Could not cancel this order.";
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { publicToken: token },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          stockDeducted: true,
          items: { select: { productSlug: true, quantity: true } },
        },
      });

      if (!order || !canCustomerCancel(order.status)) {
        return "Could not cancel this order.";
      }

      const updated = await tx.order.updateMany({
        where: { id: order.id, status: "PENDING" },
        data: { status: "CANCELLED" },
      });
      if (updated.count !== 1) {
        return "Could not cancel this order.";
      }

      // Trade-off: promo usedCount is not restored when an order is cancelled.
      // Trade-off: promo usedCount is not restored when an order is cancelled.
      if (order.stockDeducted) {
        const totals = new Map<string, number>();
        for (const item of order.items) {
          totals.set(
            item.productSlug,
            (totals.get(item.productSlug) ?? 0) + item.quantity
          );
        }
        for (const [slug, qty] of totals) {
          const res = await tx.product.updateMany({
            where: { slug },
            data: { stock: { increment: qty } },
          });
          if (res.count === 0) {
            console.error(`stock restore failed: product not found for slug ${slug}`);
          }
        }
        await tx.order.update({
          where: { id: order.id },
          data: { stockDeducted: false },
        });
      }

      await writeAuditLog(tx, {
        action: "order.cancelled_by_customer",
        entityType: "Order",
        entityId: order.id,
        details: `${order.orderNumber ?? order.id} PENDING->CANCELLED by customer`,
      });

      return null;
    });

    if (result !== null) return result;
  } catch (e) {
    logSafeError("cancelOrderByToken failed", e);
    return "Could not cancel this order. Please try again.";
  }

  revalidatePath(`/order/${token}`);
  revalidatePath("/admin");
  revalidatePath("/admin/activity");
  return null;
}