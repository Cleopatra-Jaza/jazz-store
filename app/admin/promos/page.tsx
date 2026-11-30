import { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { createPromo, setPromoActive } from "@/app/admin/actions";

export const metadata: Metadata = {
  title: "Promo codes | Admin",
  robots: { index: false, follow: false },
};

async function createPromoAction(formData: FormData) {
  await createPromo(null, formData);
}

async function PromosContent() {
  if (!(await isAdmin())) redirect("/admin/login");

  const promos = await prisma.promoCode.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <main className="min-h-[85vh] pt-10 pb-20 px-6 lg:px-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-foreground font-display mb-6">
          Promo codes
        </h1>

        <form action={createPromoAction} className="mb-8 space-y-3 rounded-2xl border border-border bg-surface p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-sm text-foreground" htmlFor="code">Code</label>
              <input id="code" name="code" required maxLength={32} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-foreground" />
            </div>
            <div>
              <label className="text-sm text-foreground" htmlFor="type">Type</label>
              <select id="type" name="type" className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-foreground">
                <option value="PERCENT">Percent</option>
                <option value="FIXED">Fixed (LKR)</option>
              </select>
            </div>
            <div>
              <label className="text-sm text-foreground" htmlFor="value">Value</label>
              <input id="value" name="value" required className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-foreground" />
            </div>
            <div>
              <label className="text-sm text-foreground" htmlFor="minSubtotal">Min subtotal</label>
              <input id="minSubtotal" name="minSubtotal" defaultValue="0" className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-foreground" />
            </div>
            <div>
              <label className="text-sm text-foreground" htmlFor="maxUses">Max uses (optional)</label>
              <input id="maxUses" name="maxUses" className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-foreground" />
            </div>
            <div>
              <label className="text-sm text-foreground" htmlFor="expiresAt">Expires at (optional)</label>
              <input id="expiresAt" name="expiresAt" type="datetime-local" className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-foreground" />
            </div>
          </div>
          <button type="submit" className="rounded-full bg-accent px-4 py-1.5 text-sm text-white hover:bg-accent-hover">
            Create promo
          </button>
        </form>

        <ul className="space-y-3">
          {promos.map((p) => (
            <li key={p.id} className="rounded-2xl border border-border bg-surface p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-foreground">{p.code}</span>
                <form action={setPromoActive}>
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="active" value={String(!p.active)} />
                  <button type="submit" className="text-xs text-accent hover:underline">
                    {p.active ? "Deactivate" : "Activate"}
                  </button>
                </form>
              </div>
              <p className="text-muted-foreground">
                {p.type} {String(p.value)} · used {p.usedCount}
                {p.maxUses ? `/${p.maxUses}` : ""} · min {String(p.minSubtotal)}
                {p.expiresAt ? ` · expires ${p.expiresAt.toLocaleString()}` : ""}
                {" · "}
                {p.active ? "active" : "inactive"}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

export default function PromosPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading promos...</p>}>
      <PromosContent />
    </Suspense>
  );
}