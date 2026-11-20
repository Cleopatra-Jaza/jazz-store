"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { OrderStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  isAdmin,
  passwordMatches,
  setAdminCookie,
  clearAdminCookie,
  getClientIp,
} from "@/lib/admin-auth";
import { isLimited, recordFailure, clearLimit } from "@/lib/rate-limit";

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

  if (!orderId || !(status in OrderStatus)) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!order || order.status === OrderStatus.CANCELLED) return;

  if (status === OrderStatus.CANCELLED) {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id: orderId, status: { not: OrderStatus.CANCELLED } },
        data: { status: OrderStatus.CANCELLED },
      });
      if (updated.count !== 1) return;

      if (order.stockDeducted) {
        const totals = new Map<string, number>();
        for (const item of order.items) {
          totals.set(
            item.productSlug,
            (totals.get(item.productSlug) ?? 0) + item.quantity
          );
        }
        for (const [slug, qty] of totals) {
          await tx.product
            .update({
              where: { slug },
              data: { stock: { increment: qty } },
            })
            .catch(() => undefined);
        }
        await tx.order.update({
          where: { id: orderId },
          data: { stockDeducted: false },
        });
      }
    });
  } else {
    await prisma.order.update({
      where: { id: orderId },
      data: { status: status as OrderStatus },
    });
  }

  revalidatePath("/admin");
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
