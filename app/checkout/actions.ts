"use server";

import { prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/admin-auth";
import { checkRateLimit } from "@/lib/rate-limit";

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
}

export type CheckoutResult =
  | { ok: true; orderId: string }
  | { ok: false; error: string };

const NAME_MAX = 80;
const ADDRESS_MAX = 200;
const CITY_MAX = 60;
const NOTES_MAX = 300;
const EMAIL_MAX = 120;
const SLUG_MAX = 80;

function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (/^947\d{8}$/.test(digits)) return "0" + digits.slice(2);
  if (/^07\d{8}$/.test(digits)) return digits;
  if (/^7\d{8}$/.test(digits)) return "0" + digits;
  return null;
}

export async function placeOrder(input: CheckoutInput): Promise<CheckoutResult> {
  // Honeypot: silently accept without creating an order.
  if (input?.website && String(input.website).trim() !== "") {
    return { ok: true, orderId: "received" };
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
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return { ok: false, error: "Invalid quantity in your cart." };
    }
    cleanedItems.push({ slug, color, size, quantity });
  }

  const slugs = [...new Set(cleanedItems.map((i) => i.slug))];
  let products;
  try {
    products = await prisma.product.findMany({
      where: { slug: { in: slugs } },
      include: { variants: true },
    });
  } catch (e) {
    console.error("placeOrder lookup failed", e);
    return { ok: false, error: "Could not place your order. Please try again." };
  }
  const bySlug = new Map(products.map((p) => [p.slug, p]));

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

  try {
    const order = await prisma.order.create({
      data: {
        customerName,
        phone,
        email: email || null,
        address,
        city,
        notes: notes || null,
        subtotal: Math.round(subtotal * 100) / 100,
        items: { create: orderItems },
      },
      select: { id: true },
    });
    return { ok: true, orderId: order.id };
  } catch (e) {
    console.error("placeOrder failed", e);
    return { ok: false, error: "Could not place your order. Please try again." };
  }
}
