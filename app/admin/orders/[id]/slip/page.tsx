import { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { formatPrice } from "@/data/products";
import PrintButton from "@/components/PrintButton";

export const metadata: Metadata = {
  title: "Packing slip | Admin",
  robots: { index: false, follow: false },
};

async function SlipContent({ id }: { id: string }) {
  if (!(await isAdmin())) redirect("/admin/login");

  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true },
  });
  if (!order) notFound();

  const total = new Prisma.Decimal(order.subtotal)
    .sub(new Prisma.Decimal(order.discountTotal))
    .sub(new Prisma.Decimal(order.refundedTotal));

  return (
    <main className="slip-main">
      <style>{`
        @media print {
          header, footer, nav, .no-print { display: none !important; }
          body { background: #fff !important; color: #000 !important; }
          .slip-main { padding: 0 !important; }
        }
        @page { size: A4; margin: 12mm; }
        .slip { max-width: 180mm; margin: 0 auto; font-family: system-ui, sans-serif; color: #000; background: #fff; }
        .slip h1 { font-size: 18px; margin-bottom: 8px; }
        .slip table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        .slip th, .slip td { border: 1px solid #000; padding: 4px 6px; font-size: 12px; }
      `}</style>
      <div className="slip">
        <div className="no-print mb-4 flex gap-2">
          <PrintButton />
          <a href={`/admin/orders/${order.id}`} className="rounded-full border border-border px-4 py-1.5 text-sm text-foreground hover:bg-surface">
            Back to order
          </a>
        </div>
        <h1>Packing slip — {order.orderNumber ?? order.id.slice(-8).toUpperCase()}</h1>
        <p className="text-sm">Date: {order.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Colombo" })}</p>
        <div className="mt-4 text-sm">
          <p className="font-semibold">{order.customerName}</p>
          <p>{order.phone}</p>
          <p>{order.address}, {order.city}</p>
          {order.notes && <p>Notes: {order.notes}</p>}
        {order.promoCode && <p>Promo: {order.promoCode} (discount {formatPrice(Number(order.discountTotal))})</p>}
        </div>
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Colour</th>
              <th>Size</th>
              <th>Qty</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{item.color}</td>
                <td>{item.size}</td>
                <td>{item.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-sm font-semibold">
          Cash on Delivery, collect {formatPrice(Number(total))}
        </p>
      </div>
    </main>
  );
}

export default function PackingSlipPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading slip...</p>}>
      <SlipWrapper params={params} />
    </Suspense>
  );
}

async function SlipWrapper({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SlipContent id={id} />;
}