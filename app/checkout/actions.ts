"use server";

import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/admin-auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { Prisma } from "@prisma/client";
import { isAllowedSize } from "@/lib/sizes";
import { normalizePhone } from "@/lib/phone";
import { normalizeCode, isPromoUsable, computeDiscountCents } from "@/lib/promo";
import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { sendEmail } from "@/lib/email";
import { buildConfirmationEmail } from "@/lib/email-templates";

export interface CheckoutItemInput {
  slug: string;
  color: string;
  size: string;
  quantity: number;
}

export interface CheckoutInput {
  customerName: string;
  phone: string;
  email?: string;
  address: string;
  city: string;
  notes?: string;
  items: CheckoutItemInput[];
  website?: string; // honeypot
  promoCode?: string;
}

export type CheckoutResult =
  | { ok: true; orderId: string; orderNumber: string; publicToken: string }
  | { ok: false; error: string };

const NAME_MAX = 80;
const ADDRESS_MAX = 200;
const CITY_MAX = 60;
const NOTES_MAX = 300;
const EMAIL_MAX = 120;
const SLUG_MAX = 80;

const recentOrders = new Map<
  string,
  { orderId: string; orderNumber: string; publicToken: string; expiresAt: number }
>();

function cleanupRecent(now: number) {
  for (const [key, value] of recentOrders) {
    if (value.expiresAt <= now) recentOrders.delete(key);
  }
}

class InsufficientStockError extends Error {
  constructor(
    public productName: string,
    public available: number
  ) {
    super("insufficient stock");
  }
}

class PromoInvalidError extends Error {}

function generateOrderNumber(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "JZ-";
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function dedupeKey(
  ip: string,
  customerName: string,
  phone: string,
  items: CheckoutItemInput[]
): string {
  return `${ip}|${customerName}|${phone}|${items
    .map((i) => `${i.slug}:${i.color}:${i.size}:${i.quantity}`)
    .join(",")}`;
}

export async function placeOrder(input: CheckoutInput): Promise<CheckoutResult> {
  // Honeypot: silently accept without creating an order.
  if (input?.website && String(input.website).trim() !== "") {
    return { ok: true, orderId: "received", orderNumber: "JZ-000000", publicToken: randomUUID() };
  }

  const ip = await getClientIp();
  const rl = checkRateLimit(`checkout:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return { ok: false, error: "Too many requests. Please try again later." };
  }

  const customerName = String(input?.customerName ?? "").trim();
  const phoneRaw = String(input?.phone ?? "").trim();
  const email = String(input?.email ?? "").trim();
  const address = String(input?.address ?? "").trim();
  const city = String(input?.city ?? "").trim();
  const notes = String(input?.notes ?? "").trim();

  if (!customerName || customerName.length > NAME_MAX) {
    return { ok: false, error: "Please enter a valid name (max 80 characters)." };
  }
  const phone = normalizePhone(phoneRaw);
  if (!phone) {
    return {
      ok: false,
      error: "Please enter a valid Sri Lankan mobile number (07XXXXXXXX).",
    };
  }
  if (email) {
    if (email.length > EMAIL_MAX || !/^\S+@\S+\.\S+$/.test(email)) {
      return { ok: false, error: "Please enter a valid email address." };
    }
  }
  if (!address || address.length > ADDRESS_MAX) {
    return { ok: false, error: "Please enter a valid address (max 200 characters)." };
  }
  if (!city || city.length > CITY_MAX) {
    return { ok: false, error: "Please enter a valid city (max 60 characters)." };
  }
  if (notes.length > NOTES_MAX) {
    return { ok: false, error: "Notes must be 300 characters or fewer." };
  }

  if (!Array.isArray(input?.items) || input.items.length === 0) {
    return { ok: false, error: "Your cart is empty." };
  }
  if (input.items.length > 50) {
    return { ok: false, error: "Too many items in your cart." };
  }

  const cleanedItems: CheckoutItemInput[] = [];
  for (const item of input.items) {
    const slug = String(item?.slug ?? "").trim();
    const color = String(item?.color ?? "").trim();
    const size = String(item?.size ?? "").trim();
    const quantity = Number(item?.quantity);
    if (!slug || slug.length > SLUG_MAX || !color || color.length > SLUG_MAX || !size || size.length > SLUG_MAX) {
      return { ok: false, error: "Invalid item in your cart." };
    }
    if (!isAllowedSize(size)) {
      return { ok: false, error: "Invalid size in your cart." };
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return { ok: false, error: "Invalid quantity in your cart." };
    }
    cleanedItems.push({ slug, color, size, quantity });
  }

  const code = normalizeCode(String(input?.promoCode ?? ""));

  if (code) {
    const rlPromo = checkRateLimit(`promo:${ip}`, 10, 15 * 60 * 1000);
    if (!rlPromo.allowed) {
      return { ok: false, error: "Too many requests. Please try again later." };
    }
  }

  const slugs = [...new Set(cleanedItems.map((i) => i.slug))];

  let products;
  try {
    products = await prisma.product.findMany({
      where: { slug: { in: slugs }, active: true },
      include: { variants: true },
    });
  } catch (e) {
    console.error("placeOrder lookup failed", e);
    return { ok: false, error: "Could not place your order. Please try again." };
  }
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const byId = new Map(products.map((p) => [p.id, p]));

  const orderItems: {
    productSlug: string;
    name: string;
    color: string;
    size: string;
    unitPrice: number;
    quantity: number;
  }[] = [];
  let subtotal = 0;

  for (const item of cleanedItems) {
    const product = bySlug.get(item.slug);
    if (!product) {
      return { ok: false, error: "An item in your cart is no longer available." };
    }
    if (!product.variants.some((v) => v.color === item.color)) {
      return { ok: false, error: `${product.name}: selected color is unavailable.` };
    }
    if (!product.sizes.includes(item.size)) {
      return { ok: false, error: `${product.name}: selected size is unavailable.` };
    }

    const unitPrice = Number(product.price);
    subtotal += unitPrice * item.quantity;
    orderItems.push({
      productSlug: product.slug,
      name: product.name,
      color: item.color,
      size: item.size,
      unitPrice,
      quantity: item.quantity,
    });
  }

  // Aggregate requested quantity per product for atomic stock decrement.
  const totals = new Map<string, number>();
  for (const item of cleanedItems) {
    const product = bySlug.get(item.slug)!;
    totals.set(product.id, (totals.get(product.id) ?? 0) + item.quantity);
  }

  // Friendly pre-check (transaction still enforces atomically).
  for (const [productId, qty] of totals) {
    const product = byId.get(productId)!;
    if (product.stock < qty) {
      return {
        ok: false,
        error: `${product.name}: only ${product.stock} left in stock.`,
      };
    }
  }

  // Server-side duplicate guard (best-effort, per instance).
  const key = dedupeKey(ip, customerName, phone, cleanedItems);
  const now = Date.now();
  cleanupRecent(now);
  const recent = recentOrders.get(key);
  if (recent && recent.expiresAt > now) {
    return {
      ok: true,
      orderId: recent.orderId,
      orderNumber: recent.orderNumber,
      publicToken: recent.publicToken,
    };
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const order = await prisma.$transaction(async (tx) => {
        let promoCodeStr: string | null = null;
        let discountCents = 0;

        if (code) {
          const promo = await tx.promoCode.findUnique({ where: { code } });
          if (!promo || !isPromoUsable(promo as unknown as Parameters<typeof isPromoUsable>[0], Math.round(subtotal * 100), new Date())) {
            throw new PromoInvalidError();
          }
          const redeem = await tx.promoCode.updateMany({
            where: { id: promo.id, active: true, usedCount: promo.usedCount },
            data: { usedCount: { increment: 1 } },
          });
          if (redeem.count !== 1) {
            throw new PromoInvalidError();
          }
          discountCents = computeDiscountCents(promo.type, promo.value.toString(), Math.round(subtotal * 100));
          promoCodeStr = promo.code;
        }

        for (const [productId, qty] of totals) {
          const product = byId.get(productId)!;
          const res = await tx.product.updateMany({
            where: { id: productId, stock: { gte: qty }, active: true },
            data: { stock: { decrement: qty } },
          });
          if (res.count !== 1) {
            throw new InsufficientStockError(product.name, product.stock);
          }
        }

        const created = await tx.order.create({
          data: {
            customerName,
            phone,
            email: email || null,
            address,
            city,
            notes: notes || null,
            subtotal: Math.round(subtotal * 100) / 100,
            orderNumber: generateOrderNumber(),
            publicToken: randomUUID(),
            stockDeducted: true,
            promoCode: promoCodeStr,
            discountTotal: Math.round(discountCents) / 100,
            items: { create: orderItems },
          },
          select: { id: true, orderNumber: true, publicToken: true, discountTotal: true },
        });
        return created;
      });

      recentOrders.set(key, {
        orderId: order.id,
        orderNumber: order.orderNumber!,
        publicToken: order.publicToken!,
        expiresAt: Date.now() + 10_000,
      });

      if (email) {
        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://jazz-store.vercel.app";
        const emailOrder = {
          orderNumber: order.orderNumber,
          publicToken: order.publicToken,
          subtotal,
          discountTotal: Number(order.discountTotal),
          items: orderItems.map((i) => ({
            name: i.name,
            color: i.color,
            size: i.size,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
          })),
        };
        after(async () => {
          try {
            const { subject, html, text } = buildConfirmationEmail(emailOrder, siteUrl);
            await sendEmail({ to: email, subject, html, text });
          } catch (e) {
            console.error("confirmation email failed", e);
          }
        });
      }

      return {
        ok: true,
        orderId: order.id,
        orderNumber: order.orderNumber!,
        publicToken: order.publicToken!,
      };
    } catch (e) {
      if (e instanceof InsufficientStockError) {
        return {
          ok: false,
          error: `${e.productName}: only ${e.available} left in stock.`,
        };
      }
      if (e instanceof PromoInvalidError) {
        return { ok: false, error: "This code is not valid." };
      }
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002" &&
        attempt < 2
      ) {
        continue;
      }
      console.error("placeOrder failed", e);
      return { ok: false, error: "Could not place your order. Please try again." };
    }
  }

  return { ok: false, error: "Could not place your order. Please try again." };
}

export async function getUnavailableCartItemKeys(
  items: unknown
): Promise<string[]> {
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return [];
  }
  const cleaned: { slug: string; color: string; size: string }[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== "object") return [];
    const r = raw as Record<string, unknown>;
    const slug = typeof r.slug === "string" ? r.slug.trim() : "";
    const color = typeof r.color === "string" ? r.color.trim() : "";
    const size = typeof r.size === "string" ? r.size.trim() : "";
    if (!slug || slug.length > 100 || !color || color.length > 100 || !size || size.length > 100) {
      return [];
    }
    cleaned.push({ slug, color, size });
  }
  const slugs = [...new Set(cleaned.map((i) => i.slug))];
  if (slugs.length === 0) return [];
  const products = await prisma.product.findMany({
    where: { slug: { in: slugs }, active: true },
    include: { variants: true },
  });
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const unavailable = new Set<string>();
  for (const item of cleaned) {
    const key = `${item.slug}__${item.color}__${item.size}`;
    const product = bySlug.get(item.slug);
    if (!product) {
      unavailable.add(key);
      continue;
    }
    if (!product.variants.some((v) => v.color === item.color)) {
      unavailable.add(key);
      continue;
    }
    if (!product.sizes.includes(item.size)) {
      unavailable.add(key);
    }
  }
  return [...unavailable];
}

