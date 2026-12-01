import { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/data/products";
import { updateOrderStatus } from "@/app/admin/actions";
import { allowedNextStatuses } from "@/lib/order-status";
import AdminNoteForm from "@/components/AdminNoteForm";
import RefundForm from "@/components/RefundForm";
import { remainingCents } from "@/lib/refund";

export const metadata: Metadata = {
  title: "Order | Admin",
  robots: { index: false, follow: false },
};

async function OrderContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true },
  });
  if (!order) notFound();

  const refunds = await prisma.refund.findMany({
    where: { orderId: id },
    orderBy: { createdAt: "desc" },
  });
  const hasRestocked = refunds.some((r) => r.restocked);
  const remaining = remainingCents(
    order.subtotal.toString(),
    order.refundedTotal.toString(),
    order.discountTotal.toString()
  );

  return (
    <main className="min-h-[85vh] pt-10 pb-20 px-6 lg:px-12">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold text-foreground font-display mb-6">
          Order #{order.orderNumber ?? order.id.slice(-8).toUpperCase()}
          <span className="ml-3 text-sm font-medium text-muted-foreground border border-border rounded-full px-3 py-1 align-middle">
            {order.status}
          </span>
        </h1>
        <p className="text-sm text-muted-foreground mb-6">
          {order.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Colombo" })}
        </p>

        <div className="rounded-2xl border border-border bg-surface p-5 mb-6">
          <p className="text-foreground font-medium">{order.customerName}</p>
          <p className="text-sm text-muted-foreground">
            {order.phone}
            {order.email ? ` | ${order.email}` : ""}
          </p>
          <p className="text-sm text-muted-foreground">
            {order.address}, {order.city}
          </p>
          {order.notes && (
            <p className="text-sm text-muted-foreground">Notes: {order.notes}</p>
          )}
        </div>


        <p className="mb-6 text-sm">
          <a
            href={`/admin/orders/${order.id}/slip`}
            className="text-accent hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Print slip
          </a>
        </p>

        <AdminNoteForm orderId={order.id} initialNote={order.adminNote ?? null} />

        <section className="mb-6 rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold text-foreground mb-3">Refunds</h2>
          {order.promoCode && (
            <p className="text-sm text-muted-foreground mb-2">
              Promo: {order.promoCode} · Discount: {formatPrice(Number(order.discountTotal))}
            </p>
          )}
          <p className="text-sm text-muted-foreground mb-2">
            Refunded total: {formatPrice(Number(order.refundedTotal))} · Refundable:{" "}
            {formatPrice(remaining / 100)}
          </p>
          {refunds.length > 0 && (
            <ul className="space-y-2 mb-4">
              {refunds.map((r) => (
                <li key={r.id} className="text-sm text-foreground">
                  {r.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Colombo" })} —{" "}
                  {formatPrice(Number(r.amount))}
                  {r.reason ? ` — ${r.reason}` : ""}
                  {r.restocked ? " (restocked)" : ""}
                </li>
              ))}
            </ul>
          )}
          {order.status === "DELIVERED" && remaining > 0 && (
            <RefundForm
              orderId={order.id}
              remainingCents={remaining}
              hasRestocked={hasRestocked}
            />
          )}
        </section>

        {order.courier && order.trackingNumber && (
          <div className="mb-6 rounded-2xl border border-border bg-surface p-4 text-sm text-foreground">
            <p>Courier: {order.courier}</p>
            <p>Tracking: {order.trackingNumber}</p>
            {order.shippedAt && (
              <p>
                Shipped:{" "}
                {order.shippedAt.toLocaleString("en-GB", { timeZone: "Asia/Colombo" })}
              </p>
            )}
          </div>
        )}

        {allowedNextStatuses(order.status).includes("SHIPPED") ? (
          <form action={updateOrderStatus} className="mb-6 space-y-3">
            <input type="hidden" name="orderId" value={order.id} />
            <input type="hidden" name="status" value="SHIPPED" />
            <div>
              <label htmlFor="courier" className="text-sm font-medium text-foreground">
                Courier
              </label>
              <input
                id="courier"
                name="courier"
                required
                maxLength={60}
                pattern="[A-Za-z0-9 &'.,-]+"
                title="Letters, digits, space, &, ., ,, ', -"
                className="mt-1 w-full rounded-xl border border-border bg-surface px-4 py-2 text-foreground"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Letters, digits, space, &, ., ,, &apos;, -
              </p>
            </div>
            <div>
              <label htmlFor="trackingNumber" className="text-sm font-medium text-foreground">
                Tracking number
              </label>
              <input
                id="trackingNumber"
                name="trackingNumber"
                required
                maxLength={100}
                pattern="[A-Za-z0-9_.\-/]+"
                title="Letters, digits, -, _, /, ."
                className="mt-1 w-full rounded-xl border border-border bg-surface px-4 py-2 text-foreground"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Letters, digits, -, _, /, .
              </p>
            </div>
            <button
              type="submit"
              className="rounded-full bg-accent px-4 py-1.5 text-sm text-white hover:bg-accent-hover"
            >
              Mark shipped
            </button>
          </form>
        ) : (
          <form action={updateOrderStatus} className="mb-6 flex flex-wrap gap-2">
            <input type="hidden" name="orderId" value={order.id} />
            {allowedNextStatuses(order.status).map((s) => (
              <button
                key={s}
                type="submit"
                name="status"
                value={s}
                className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:bg-surface"
              >
                {s}
              </button>
            ))}
          </form>
        )}

        <ul className="space-y-2 mb-6">
          {order.items.map((item) => (
            <li
              key={item.id}
              className="flex justify-between gap-3 rounded-2xl border border-border bg-surface p-4 text-sm"
            >
              <span className="text-foreground">
                {item.name} ({item.color} / {item.size}) x {item.quantity}
              </span>
              <span className="text-foreground">
                {formatPrice(Number(item.unitPrice) * item.quantity)}
              </span>
            </li>
          ))}
        </ul>

        <div className="flex justify-between border-t border-border pt-3 font-semibold text-foreground">
          <span>Total</span>
          <span>{formatPrice(Number(order.subtotal))}</span>
        </div>
      </div>
    </main>
  );
}

export default function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading order...</p>}>
      <OrderContent params={params} />
    </Suspense>
  );
}

