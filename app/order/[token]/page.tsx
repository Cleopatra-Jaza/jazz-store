import { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/data/products";
import Button from "@/components/ui/Button";
import CancelOrderForm from "@/components/CancelOrderForm";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

async function OrderContent({ token }: { token: string }) {
  const order = await prisma.order.findUnique({
    where: { publicToken: token },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      subtotal: true,
      discountTotal: true,
      promoCode: true,
      customerName: true,
      phone: true,
      address: true,
      city: true,
      notes: true,
      courier: true,
      trackingNumber: true,
      shippedAt: true,
      items: {
        select: {
          id: true,
          name: true,
          color: true,
          size: true,
          quantity: true,
          unitPrice: true,
        },
      },
    },
  });

  if (!order) notFound();

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold text-foreground mb-3 font-display">
        Order placed
      </h1>
      <p className="text-muted-foreground mb-2">
        Thank you! We will contact you shortly to confirm your order.
      </p>
      <p className="text-sm text-muted-foreground mb-8">
        Order reference: {order.orderNumber ?? order.id.slice(-8).toUpperCase()}
      </p>

      <div className="rounded-2xl border border-border bg-surface p-5 mb-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">Summary</h2>
        <ul className="space-y-2 mb-4">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-3 text-sm">
              <span className="text-foreground">
                {item.name}
                <span className="text-muted-foreground">
                  {" "}
                  ({item.color} / {item.size}) x {item.quantity}
                </span>
              </span>
              <span className="text-foreground">
                {formatPrice(Number(item.unitPrice) * item.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between border-t border-border pt-3 font-semibold text-foreground">
          <span>Total</span>
          <span>{formatPrice(Number(order.subtotal) - Number(order.discountTotal ?? 0))}</span>
        </div>
        {Number(order.discountTotal ?? 0) > 0 && (
          <p className="mt-1 text-xs text-muted-foreground">
            Promo: {order.promoCode} · Discount {formatPrice(Number(order.discountTotal))}
          </p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          Payment: Cash on Delivery
        </p>
      </div>

      <div className="flex flex-col gap-2 text-sm text-muted-foreground mb-8">
        <p>{order.customerName}</p>
        <p>{order.phone}</p>
        <p>
          {order.address}, {order.city}
        </p>
        {order.notes && <p>Notes: {order.notes}</p>}
      </div>

      {order.trackingNumber && (
        <div className="rounded-2xl border border-border bg-surface p-5 mb-6 text-sm text-foreground">
          {order.courier && <p>Courier: {order.courier}</p>}
          <p>Tracking: {order.trackingNumber}</p>
          {order.shippedAt && (
            <p>
              Shipped:{" "}
              {order.shippedAt.toLocaleString("en-GB", { timeZone: "Asia/Colombo" })}
            </p>
          )}
        </div>
      )}

      {order.status === "CANCELLED" && (
        <p className="mb-6 text-sm font-medium text-red-500">
          This order has been cancelled.
        </p>
      )}

      {order.status === "PENDING" && (
        <div className="mb-6">
          <CancelOrderForm token={token} />
        </div>
      )}

      <Button variant="primary" size="lg" href="/products">
        Continue shopping
      </Button>
    </div>
  );
}

export default function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <main className="min-h-[85vh] pt-10 pb-20 px-6 lg:px-12">
      <Suspense fallback={<p className="text-muted-foreground">Loading order...</p>}>
        <OrderWrapper params={params} />
      </Suspense>
    </main>
  );
}

async function OrderWrapper({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <OrderContent token={token} />;
}