import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { toCsvField, toCsvNumber } from "@/lib/csv";
import { OrderStatus } from "@prisma/client";
import { Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
  if (!(await isAdmin())) {
    return new NextResponse(null, { status: 401 });
  }

  const rawStatus = request.nextUrl.searchParams.get("status")?.trim();
  const status = rawStatus && Object.values(OrderStatus).includes(rawStatus as OrderStatus)
    ? (rawStatus as OrderStatus)
    : undefined;
  const where = status ? { status } : {};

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
    "paymentNote",
    "itemCount",
    "subtotal",
    "discountTotal",
    "refundedTotal",
    "paidTotal",
    "courier",
    "trackingNumber",
  ];

  const rows: string[] = [header.map(toCsvField).join(",")];
  for (const o of orders) {
    const itemCount = o.items.reduce((s, i) => s + i.quantity, 0);
    const createdAt = o.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Colombo" });
    const paid = new Prisma.Decimal(o.subtotal)
      .sub(new Prisma.Decimal(o.discountTotal))
      .sub(new Prisma.Decimal(o.refundedTotal));
    rows.push(
      [
        toCsvField(o.orderNumber ?? o.id.slice(-8).toUpperCase()),
        toCsvField(createdAt),
        toCsvField(o.status),
        toCsvField("COD"),
        toCsvNumber(itemCount),
        toCsvNumber(o.subtotal.toString()),
        toCsvNumber(o.discountTotal.toString()),
        toCsvNumber(o.refundedTotal.toString()),
        toCsvNumber(paid.toString()),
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