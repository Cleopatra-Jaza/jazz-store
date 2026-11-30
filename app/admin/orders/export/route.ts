import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { toCsvField } from "@/lib/csv";
import { OrderStatus } from "@prisma/client";

export async function GET(request: NextRequest) {
  if (!(await isAdmin())) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  const status = request.nextUrl.searchParams.get("status")?.trim() || undefined;
  const where = status ? { status: status as OrderStatus } : {};

  const orders = await prisma.order.findMany({
    where,
    include: { items: true },
    orderBy: { createdAt: "desc" },
    take: 5000,
  });

  const header = [
    "orderNumber",
    "createdAt",
    "status",
    "payment",
    "itemCount",
    "subtotal",
    "refundedTotal",
    "courier",
    "trackingNumber",
  ];

  const rows: string[] = [header.map(toCsvField).join(",")];
  for (const o of orders) {
    const itemCount = o.items.reduce((s, i) => s + i.quantity, 0);
    const createdAt = o.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Colombo" });
    rows.push(
      [
        toCsvField(o.orderNumber ?? o.id.slice(-8).toUpperCase()),
        toCsvField(createdAt),
        toCsvField(o.status),
        toCsvField("COD"),
        toCsvField(itemCount),
        toCsvField(o.subtotal.toString()),
        toCsvField(o.refundedTotal.toString()),
        toCsvField(o.courier ?? ""),
        toCsvField(o.trackingNumber ?? ""),
      ].join(",")
    );
  }

  await prisma.$transaction(async (tx) => {
    await writeAuditLog(tx, {
      action: "orders.exported",
      entityType: "Order",
      entityId: "bulk",
      details: `${orders.length} rows`,
    });
  });

  const csv = rows.join("\r\n") + "\r\n";
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="orders.csv"',
      "Cache-Control": "no-store",
    },
  });
}