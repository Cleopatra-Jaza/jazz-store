"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { OrderStatus, Gender, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logSafeError } from "@/lib/safe-log";
import {
  isAdmin,
  passwordMatches,
  setAdminCookie,
  clearAdminCookie,
  getClientIp,
} from "@/lib/admin-auth";
import { isLimited, recordFailure, clearLimit } from "@/lib/rate-limit";
import { generateUniqueSlug } from "@/lib/products";
import { isAllowedImageUrl } from "@/lib/image-allowlist";
import { isAllowedSize } from "@/lib/sizes";
import { canTransition } from "@/lib/order-status";
import { writeAuditLog } from "@/lib/audit";
import { parseRefundAmount, remainingCents } from "@/lib/refund";
import { parseCourier, parseTrackingNumber } from "@/lib/tracking";
import { normalizeCode } from "@/lib/promo";
import { sendEmail } from "@/lib/email";
import { buildShippedEmail } from "@/lib/email-templates";

export async function login(
  _prev: string | null,
  formData: FormData
): Promise<string | null> {
  const ip = await getClientIp();
  const key = `admin-login:${ip}`;
  if (isLimited(key, 5)) {
    return "Too many failed attempts. Please try again later.";
  }

  const password = String(formData.get("password") ?? "");
  if (!passwordMatches(password)) {
    recordFailure(key, 15 * 60 * 1000);
    await new Promise((r) => setTimeout(r, 800));
    return "Invalid credentials.";
  }

  clearLimit(key);
  await setAdminCookie();
  redirect("/admin");
}

export async function logout(): Promise<void> {
  await clearAdminCookie();
  redirect("/admin/login");
}

export async function updateOrderStatus(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");

  const orderId = String(formData.get("orderId") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();

  if (!orderId || !Object.values(OrderStatus).includes(status as OrderStatus)) {
    return;
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!order || order.status === OrderStatus.CANCELLED) return;

  const target = status as OrderStatus;
  if (!canTransition(order.status, target)) return;

  if (target === OrderStatus.CANCELLED) {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: orderId, status: order.status },
        data: { status: OrderStatus.CANCELLED },
      });
      if (updated.count !== 1) return;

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
          where: { id: orderId },
          data: { stockDeducted: false },
        });
      }

      await writeAuditLog(tx, {
        action: "order.cancelled",
        entityType: "Order",
        entityId: orderId,
        details: `${order.orderNumber ?? orderId} ${order.status}->CANCELLED`,
      });
    });
  } else if (target === OrderStatus.SHIPPED) {
    const courier = parseCourier(String(formData.get("courier") ?? ""));
    const trackingNumber = parseTrackingNumber(String(formData.get("trackingNumber") ?? ""));
    if (!courier || !trackingNumber) return;

    const shipped = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: orderId, status: order.status },
        data: {
          status: OrderStatus.SHIPPED,
          courier,
          trackingNumber,
          shippedAt: new Date(),
        },
      });
      if (updated.count !== 1) return false;

      await writeAuditLog(tx, {
        action: "order.shipped",
        entityType: "Order",
        entityId: orderId,
        details: `${order.orderNumber ?? orderId} shipped via ${courier}`,
      });
      return true;
    });

    if (shipped && order.email) {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://jazz-store.vercel.app";
      const emailOrder = {
        orderNumber: order.orderNumber,
        publicToken: order.publicToken,
        subtotal: Number(order.subtotal),
        discountTotal: Number(order.discountTotal),
        items: order.items.map((i) => ({
          name: i.name,
          color: i.color,
          size: i.size,
          quantity: i.quantity,
          unitPrice: Number(i.unitPrice),
        })),
        courier,
        trackingNumber,
      };
      after(async () => {
        try {
          const { subject, html, text } = buildShippedEmail(emailOrder, siteUrl);
          await sendEmail({ to: order.email!, subject, html, text });
        } catch (e) {
          logSafeError("shipped email failed", e);
        }
      });
    }
  } else {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: orderId, status: order.status },
        data: { status: target },
      });
      if (updated.count !== 1) return;

      await writeAuditLog(tx, {
        action: "order.status_changed",
        entityType: "Order",
        entityId: orderId,
        details: `${order.orderNumber ?? orderId} ${order.status}->${target}`,
      });
    });
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function updateProductPrice(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");

  const slug = String(formData.get("slug") ?? "").trim();
  const price = Number(formData.get("price"));

  if (!slug || !Number.isFinite(price) || price <= 0 || price > 10_000_000) {
    return;
  }

  await prisma.product.update({
    where: { slug },
    data: { price: Math.round(price * 100) / 100 },
  });

  revalidatePath("/", "layout");
}

export async function addProduct(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");

  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const gender = String(formData.get("gender") ?? "").trim();
  const price = Number(formData.get("price"));
  const description = String(formData.get("description") ?? "").trim();
  const stock = Number(formData.get("stock"));
  const sizesRaw = formData.getAll("sizes").map((v) => String(v).trim());
  const sizes = sizesRaw.filter(Boolean);
  const color = String(formData.get("color") ?? "").trim();
  const hex = String(formData.get("hex") ?? "").trim();
  const image = String(formData.get("image") ?? "").trim();

  if (!name || name.length > 120) return;
  if (!category || category.length > 60) return;
  if (!["men", "women", "unisex"].includes(gender)) return;
  if (!Number.isFinite(price) || price <= 0 || price > 10_000_000) return;
  if (!description || description.length > 2000) return;
  if (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000) return;
  if (sizes.length === 0 || sizes.some((s) => !isAllowedSize(s))) return;
  if (!color || color.length > 60) return;
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
  if (!isAllowedImageUrl(image)) return;

  const slug = await generateUniqueSlug(name);

  await prisma.$transaction(async (tx) => {
    await tx.product.create({
      data: {
        slug,
        name,
        category,
        gender: gender as Gender,
        price: Math.round(price * 100) / 100,
        description,
        sizes,
        stock,
        active: true,
        variants: {
          create: [
            {
              color,
              hex,
              image,
            },
          ],
        },
      },
    });
  });

  revalidatePath("/", "layout");
  revalidatePath("/admin");
}

export async function updateProduct(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");

  const slug = String(formData.get("slug") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const gender = String(formData.get("gender") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const price = Number(formData.get("price"));
  const stock = Number(formData.get("stock"));
  const sizesRaw = formData.getAll("sizes").map((v) => String(v).trim());
  const sizes = sizesRaw.filter(Boolean);

  if (!slug) return;
  if (!name || name.length > 120) return;
  if (!category || category.length > 60) return;
  if (!["men", "women", "unisex"].includes(gender)) return;
  if (!description || description.length > 2000) return;
  if (!Number.isFinite(price) || price <= 0 || price > 10_000_000) return;
  // max 2 decimals
  if (Math.round(price * 100) !== price * 100) return;
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) return;
  if (sizes.length === 0 || sizes.some((s) => !isAllowedSize(s))) return;

  const image = String(formData.get("image") ?? "").trim();
  const color = String(formData.get("color") ?? "").trim();
  if (image && !isAllowedImageUrl(image)) return;

  const existing = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
  if (!existing) return;

  await prisma.product.update({
    where: { slug },
    data: {
      name,
      category,
      gender: gender as Gender,
      description,
      price: Math.round(price * 100) / 100,
      stock,
      sizes,
    },
  });

  if (image) {
    const variant = await prisma.variant.findFirst({
      where: { productId: existing.id, color: { equals: color, mode: "insensitive" } },
      select: { id: true },
    });
    if (variant) {
      await prisma.variant.update({
        where: { id: variant.id },
        data: { image },
      });
    }
  }

  revalidatePath("/", "layout");
  revalidatePath("/admin");
}

export async function updateAdminNote(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");

  const orderId = String(formData.get("orderId") ?? "").trim();
  const raw = String(formData.get("note") ?? "");
  const note = raw.trim();

  if (!orderId) return;
  if (note.length > 1000) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, orderNumber: true },
  });
  if (!order) return;

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: { adminNote: note === "" ? null : note },
    });
    await writeAuditLog(tx, {
      action: "order.note_updated",
      entityType: "Order",
      entityId: orderId,
      details: `${order.orderNumber ?? orderId} note updated`,
    });
  });

  revalidatePath(`/admin/orders/${orderId}`);
}

export async function createRefund(
  _prevState: string | null,
  formData: FormData
): Promise<string | null> {
  if (!(await isAdmin())) redirect("/admin/login");

  const orderId = String(formData.get("orderId") ?? "").trim();
  const amountInput = String(formData.get("amount") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 200);
  const restock = formData.get("restock") === "on";

  if (!orderId) return "Missing order.";

  const cents = parseRefundAmount(amountInput);
  if (cents === null) return "Enter a valid refund amount.";

  const amountDecimal = new Prisma.Decimal(amountInput);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) return "Order not found.";
      if (order.status !== OrderStatus.DELIVERED)
        return "Refunds are only allowed for delivered orders.";

      const remaining = remainingCents(
        order.subtotal.toString(),
        order.refundedTotal.toString(),
        order.discountTotal.toString()
      );
      if (cents > remaining) return "Amount exceeds the refundable balance.";

      if (restock) {
        if (!order.stockDeducted)
          return "Stock was not deducted for this order, nothing to restock.";
        const already = await tx.refund.count({
          where: { orderId, restocked: true },
        });
        if (already > 0) return "Items were already restocked for this order.";
      }

      const updated = await tx.order.updateMany({
        where: {
          id: orderId,
          status: OrderStatus.DELIVERED,
          refundedTotal: order.refundedTotal,
        },
        data: { refundedTotal: { increment: amountDecimal } },
      });
      if (updated.count !== 1)
        return "Order changed, please reload and try again.";

      if (restock) {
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
      }

      await tx.refund.create({
        data: {
          orderId,
          amount: amountDecimal,
          reason: reason || null,
          restocked: restock,
        },
      });

      await writeAuditLog(tx, {
        action: "order.refunded",
        entityType: "Order",
        entityId: orderId,
        details: `${order.orderNumber ?? orderId} refund ${amountInput} LKR${restock ? ", restocked" : ""}`,
      });

      return null;
    });

    if (result !== null) return result;
  } catch (e) {
    logSafeError("createRefund failed", e);
    return "Could not create refund. Please try again.";
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/activity");
  return null;
}

export async function createPromo(
  _prevState: string | null,
  formData: FormData
): Promise<string | null> {
  if (!(await isAdmin())) redirect("/admin/login");

  const code = normalizeCode(String(formData.get("code") ?? ""));
  const type = String(formData.get("type") ?? "").trim();
  const value = String(formData.get("value") ?? "").trim();
  const minSubtotal = String(formData.get("minSubtotal") ?? "0").trim();
  const maxUsesRaw = String(formData.get("maxUses") ?? "").trim();
  const expiresRaw = String(formData.get("expiresAt") ?? "").trim();

  if (!code) return "Invalid code.";
  if (type !== "PERCENT" && type !== "FIXED") return "Invalid type.";
  const valueNum = Number(value);
  if (!Number.isFinite(valueNum) || valueNum <= 0) return "Invalid value.";
  if (type === "PERCENT" && valueNum > 100) return "Percent must be 1-100.";
  const minNum = Number(minSubtotal);
  if (!Number.isFinite(minNum) || minNum < 0) return "Invalid minimum.";
  const maxUses = maxUsesRaw === "" ? null : Number(maxUsesRaw);
  if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) {
    return "Invalid max uses.";
  }
  const expiresAt = expiresRaw === "" ? null : new Date(expiresRaw);
  if (expiresAt && isNaN(expiresAt.getTime())) return "Invalid expiry.";

  try {
    await prisma.$transaction(async (tx) => {
      const created = await tx.promoCode.create({
        data: {
          code,
          type: type as "PERCENT" | "FIXED",
          value: valueNum,
          minSubtotal: minNum,
          maxUses,
          expiresAt,
          active: true,
        },
      });
      await writeAuditLog(tx, {
        action: "promo.created",
        entityType: "PromoCode",
        entityId: created.id,
        details: code,
      });
    });
  } catch (e) {
    logSafeError("createPromo failed", e);
    return "Could not create promo code.";
  }

  revalidatePath("/admin/promos");
  return null;
}

export async function setPromoActive(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");

  const id = String(formData.get("id") ?? "").trim();
  const active = String(formData.get("active") ?? "") === "true";
  if (!id) return;

  const promo = await prisma.promoCode.findUnique({ where: { id }, select: { code: true } });
  if (!promo) return;

  await prisma.$transaction(async (tx) => {
    await tx.promoCode.update({ where: { id }, data: { active } });
    await writeAuditLog(tx, {
      action: "promo.toggled",
      entityType: "PromoCode",
      entityId: id,
      details: `${promo.code} ${active ? "activated" : "deactivated"}`,
    });
  });

  revalidatePath("/admin/promos");
}

export async function setProductActive(formData: FormData): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");

  const slug = String(formData.get("slug") ?? "").trim();
  const active = String(formData.get("active") ?? "") === "true";
  if (!slug) return;

  await prisma.product.update({
    where: { slug },
    data: { active },
  });

  revalidatePath("/", "layout");
  revalidatePath("/admin");
}