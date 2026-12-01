import { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { OrderStatus } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { formatPrice } from "@/data/products";
import { logout, updateOrderStatus, updateProductPrice, addProduct, setProductActive, updateProduct } from "./actions";
import ImageUpload from "@/components/ImageUpload";
import { startOfTodayColombo, startOf7DaysAgoColombo, startOf30DaysAgoColombo } from "@/lib/date-ranges";

export const metadata: Metadata = {
  title: "Admin | Jazz",
  robots: { index: false, follow: false },
};

const STATUSES = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"];

async function AdminContent({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");

  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const statusRaw = (sp.status ?? "").trim();
  const status = Object.values(OrderStatus).includes(statusRaw as OrderStatus)
    ? (statusRaw as OrderStatus)
    : undefined;
  const page = Math.max(1, Number(sp.page ?? "1") || 1);
  const pageSize = 20;
  const where = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q, mode: "insensitive" as const } },
            { customerName: { contains: q, mode: "insensitive" as const } },
            { phone: { contains: q } },
          ],
        }
      : {}),
  };

  const [orders, totalOrders] = await Promise.all([
    prisma.order.findMany({
      where,
      include: { items: true },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.order.count({ where }),
  ]);

  const products = await prisma.product.findMany({
    select: { slug: true, name: true, price: true, active: true, stock: true, category: true, gender: true, description: true, sizes: true, variants: { select: { color: true } } },
    orderBy: { name: "asc" },
  });

  const todayStart = startOfTodayColombo(new Date());
  const sevenStart = startOf7DaysAgoColombo(new Date());
  const thirtyStart = startOf30DaysAgoColombo(new Date());

  const [
    ordersToday,
    orders7d,
    orders30d,
    revenueAgg,
    expectedAgg,
    pendingCount,
    lowStock,
    topItems,
  ] = await Promise.all([
    prisma.order.count({ where: { createdAt: { gte: todayStart }, status: { not: "CANCELLED" } } }),
    prisma.order.count({ where: { createdAt: { gte: sevenStart }, status: { not: "CANCELLED" } } }),
    prisma.order.count({ where: { createdAt: { gte: thirtyStart }, status: { not: "CANCELLED" } } }),
    prisma.order.aggregate({
      where: { status: "DELIVERED" },
      _sum: { subtotal: true, refundedTotal: true, discountTotal: true },
    }),
    prisma.order.aggregate({
      where: { status: { in: ["PENDING", "CONFIRMED", "SHIPPED"] } },
      _sum: { subtotal: true },
    }),
    prisma.order.count({ where: { status: "PENDING" } }),
    prisma.product.findMany({
      where: { active: true, stock: { lte: 5 } },
      select: { slug: true, name: true, stock: true },
      orderBy: { stock: "asc" },
      take: 10,
    }),
    prisma.orderItem.groupBy({
      by: ["productSlug"],
      where: { order: { status: { not: "CANCELLED" } } },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
  ]);

  const revenue = (revenueAgg._sum.subtotal ?? new Prisma.Decimal(0))
    .sub(revenueAgg._sum.discountTotal ?? new Prisma.Decimal(0))
    .sub(revenueAgg._sum.refundedTotal ?? new Prisma.Decimal(0));
  const expected = Number(expectedAgg._sum.subtotal ?? 0);

  const productBySlug = new Map(products.map((p) => [p.slug, p.name]));
  const topProducts = topItems.map((t) => ({
    slug: t.productSlug,
    name: productBySlug.get(t.productSlug) ?? t.productSlug,
    qty: t._sum.quantity ?? 0,
  }));

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-foreground font-display">Admin</h1>
        <form action={logout}>
          <button
            type="submit"
            className="rounded-full border border-border px-4 py-2 text-sm text-foreground hover:bg-surface transition-colors"
          >
            Log out
          </button>
        </form>
      </div>

      <section className="mb-8" aria-labelledby="dashboard-heading">
        <h2 id="dashboard-heading" className="text-xl font-semibold text-foreground mb-4">
          Dashboard
        </h2>
        <div className="grid gap-4 sm:grid-cols-3 mb-4">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="text-sm text-muted-foreground">Orders today</p>
            <p className="text-2xl font-bold text-foreground">{ordersToday}</p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="text-sm text-muted-foreground">Orders last 7 days</p>
            <p className="text-2xl font-bold text-foreground">{orders7d}</p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="text-sm text-muted-foreground">Orders last 30 days</p>
            <p className="text-2xl font-bold text-foreground">{orders30d}</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3 mb-4">
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="text-sm text-muted-foreground">Revenue (delivered)</p>
            <p className="text-2xl font-bold text-foreground">{formatPrice(Number(revenue))}</p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="text-sm text-muted-foreground">Expected (pending/confirmed/shipped)</p>
            <p className="text-2xl font-bold text-foreground">{formatPrice(expected)}</p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-4">
            <p className="text-sm text-muted-foreground">Pending orders</p>
            <p className="text-2xl font-bold text-foreground">{pendingCount}</p>
          </div>
        </div>

        <div className="mb-4">
          <h3 className="text-lg font-semibold text-foreground mb-2">Low stock (≤5)</h3>
          {lowStock.length === 0 ? (
            <p className="text-sm text-muted-foreground">None.</p>
          ) : (
            <ul className="space-y-1">
              {lowStock.map((p) => (
                <li key={p.slug} className="text-sm text-foreground">
                  {p.name} ({p.slug}) — {p.stock} left
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mb-8">
          <h3 className="text-lg font-semibold text-foreground mb-2">Top products</h3>
          {topProducts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sales yet.</p>
          ) : (
            <ol className="space-y-1">
              {topProducts.map((p, i) => (
                <li key={p.slug} className="text-sm text-foreground">
                  {i + 1}. {p.name} — {p.qty} sold
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>

      <p className="mb-6 text-sm">
        <a href="/admin/activity" className="text-accent hover:underline">
          View activity log
        </a>
        {" · "}
        <Link href="/admin/orders/export" className="text-accent hover:underline">
          Export CSV
        </Link>
      </p>
      <details className="mb-8 rounded-2xl border border-border bg-surface p-4">
        <summary className="cursor-pointer font-medium text-foreground">
          Add product
        </summary>
        <form action={addProduct} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input name="name" placeholder="Name" required className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          <input name="category" placeholder="Category" required className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          <select name="gender" required className="rounded-xl border border-border bg-background px-3 py-2 text-sm">
            <option value="unisex">unisex</option>
            <option value="men">men</option>
            <option value="women">women</option>
          </select>
          <input name="price" type="number" min="1" step="0.01" placeholder="Price" required className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          <input name="stock" type="number" min="0" placeholder="Stock" required className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          <div className="sm:col-span-2">
            <p className="text-xs text-muted-foreground mb-1">Sizes</p>
            <div className="flex flex-wrap gap-2">
              {["XS", "S", "M", "L", "XL", "XXL", "One Size"].map((s) => (
                <label key={s} className="text-sm">
                  <input type="checkbox" name="sizes" value={s} className="mr-1" />
                  {s}
                </label>
              ))}
            </div>
          </div>
          <textarea name="description" placeholder="Description" required className="sm:col-span-2 rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          <p className="sm:col-span-2 text-sm font-medium text-foreground">First variant</p>
          <input name="color" placeholder="Colour name" required className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          <input name="hex" placeholder="#rrggbb" required className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          <input name="image" id="product-image" placeholder="Image URL or /images/..." required className="sm:col-span-2 rounded-xl border border-border bg-background px-3 py-2 text-sm" />
          <ImageUpload targetInputId="product-image" />
          <button type="submit" className="sm:col-span-2 rounded-full bg-accent px-4 py-2 text-sm text-white">
            Create product
          </button>
        </form>
      </details>
      <ul className="space-y-3 mb-12">
        {products.map((p) => (
          <li
            key={`${p.slug}-${Number(p.price)}`}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4"
          >
            <span className="text-foreground">
              {p.name}
              {!p.active && (
                <span className="ml-2 text-xs text-red-500">(archived)</span>
              )}
            </span>
            <form action={updateProductPrice} className="flex items-center gap-2">
              <input type="hidden" name="slug" value={p.slug} />
              <input
                name="price"
                type="number"
                min="1"
                step="0.01"
                required
                defaultValue={Number(p.price)}
                className="w-32 rounded-full border border-border bg-background px-3 py-1 text-sm text-foreground"
              />
              <button
                type="submit"
                className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
              >
                Save
              </button>
            </form>
            <form action={setProductActive}>
              <input type="hidden" name="slug" value={p.slug} />
              <input type="hidden" name="active" value={p.active ? "false" : "true"} />
              <button
                type="submit"
                className="rounded-full border border-border px-3 py-1 text-xs text-foreground hover:bg-surface"
              >
                {p.active ? "Archive" : "Restore"}
              </button>
            </form>
            <details className="w-full basis-full">
              <summary className="cursor-pointer text-sm text-muted-foreground">
                Edit product
              </summary>
              <form action={updateProduct} className="mt-3 grid gap-2 sm:grid-cols-2">
                <input type="hidden" name="slug" value={p.slug} />
                <input name="name" defaultValue={p.name} required className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
                <input name="category" defaultValue={p.category} required className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
                <select name="gender" defaultValue={p.gender} required className="rounded-xl border border-border bg-background px-3 py-2 text-sm">
                  <option value="unisex">unisex</option>
                  <option value="men">men</option>
                  <option value="women">women</option>
                </select>
                <input name="price" type="number" min="1" step="0.01" defaultValue={Number(p.price)} required className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
                <input name="stock" type="number" min="0" defaultValue={p.stock} required className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
                <div className="sm:col-span-2">
                  <div className="flex flex-wrap gap-2">
                    {["XS", "S", "M", "L", "XL", "XXL", "One Size"].map((s) => (
                      <label key={s} className="text-sm">
                        <input type="checkbox" name="sizes" value={s} defaultChecked={p.sizes.includes(s)} className="mr-1" />
                        {s}
                      </label>
                    ))}
                  </div>
                </div>
                <textarea name="description" defaultValue={p.description} required className="sm:col-span-2 rounded-xl border border-border bg-background px-3 py-2 text-sm" />
                <select name="color" defaultValue={p.variants[0]?.color ?? ""} className="rounded-xl border border-border bg-background px-3 py-2 text-sm">
                  {p.variants.map((v) => (
                    <option key={v.color} value={v.color}>{v.color}</option>
                  ))}
                </select>
                <input name="image" id={`edit-image-${p.slug}`} placeholder="Image URL (optional)" className="sm:col-span-2 rounded-xl border border-border bg-background px-3 py-2 text-sm" />
                <ImageUpload targetInputId={`edit-image-${p.slug}`} />
                <button type="submit" className="sm:col-span-2 rounded-full bg-accent px-4 py-2 text-sm text-white">
                  Save changes
                </button>
              </form>
            </details>
          </li>
        ))}
      </ul>

      <h2 className="text-xl font-semibold text-foreground mb-4">
        Orders ({totalOrders})
      </h2>

      <form method="get" className="mb-4 flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search order #, name, phone"
          className="rounded-full border border-border bg-surface px-4 py-1.5 text-sm"
        />
        <select
          name="status"
          defaultValue={status ?? ""}
          className="rounded-full border border-border bg-surface px-4 py-1.5 text-sm"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-full bg-accent px-4 py-1.5 text-sm text-white"
        >
          Filter
        </button>
      </form>

      {orders.length === 0 ? (
        <p className="text-muted-foreground">No orders yet.</p>
      ) : (
        <ul className="space-y-4">
          {orders.map((order) => (
            <li
              key={order.id}
              className="rounded-2xl border border-border bg-surface p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="font-semibold text-foreground">
                  <a href={`/admin/orders/${order.id}`} className="hover:underline">
                    #{order.id.slice(-8).toUpperCase()}
                  </a>
                </span>
                <span className="text-sm text-muted-foreground">
                  {order.createdAt.toLocaleString("en-GB", {
                    timeZone: "Asia/Colombo",
                  })}
                </span>
                <form
                  action={updateOrderStatus}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input type="hidden" name="orderId" value={order.id} />
                  {STATUSES.map((s) => (
                    <button
                      key={s}
                      type="submit"
                      name="status"
                      value={s}
                      className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                        order.status === s
                          ? "border-accent bg-accent text-white"
                          : "border-border text-foreground hover:bg-surface"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </form>
              </div>

              <div className="text-sm text-muted-foreground mb-3">
                <p className="text-foreground">{order.customerName}</p>
                <p>
                  {order.phone}
                  {order.email ? ` · ${order.email}` : ""}
                </p>
                <p>
                  {order.address}, {order.city}
                </p>
                {order.notes && <p>Notes: {order.notes}</p>}
              </div>

              <ul className="space-y-1 mb-3 text-sm">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3">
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
                <span>{formatPrice(Number(order.subtotal))}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2 mt-4">
        {page > 1 && (
          <a
            className="rounded-full border border-border px-3 py-1 text-sm"
            href={`?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status ?? "")}&page=${page - 1}`}
          >
            Prev
          </a>
        )}
        {page * pageSize < totalOrders && (
          <a
            className="rounded-full border border-border px-3 py-1 text-sm"
            href={`?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status ?? "")}&page=${page + 1}`}
          >
            Next
          </a>
        )}
      </div>
    </div>
  );
}

export default function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  return (
    <main className="min-h-[85vh] pt-10 pb-20 px-6 lg:px-12">
      <Suspense fallback={<p className="text-muted-foreground">Loading...</p>}>
        <AdminContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}