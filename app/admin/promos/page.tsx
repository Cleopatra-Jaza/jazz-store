import { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { setPromoActive } from "@/app/admin/actions";
import PromoForm from "@/components/PromoForm";

export const metadata: Metadata = {
  title: "Promo codes | Admin",
  robots: { index: false, follow: false },
};

async function PromosContent() {
  if (!(await isAdmin())) redirect("/admin/login");

  const promos = await prisma.promoCode.findMany({ orderBy: { createdAt: "desc" } });

  return (
    <main className="min-h-[85vh] pt-10 pb-20 px-6 lg:px-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-foreground font-display mb-6">
          Promo codes
        </h1>

        <PromoForm />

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
                {p.type} {String(p.value)}  |  used {p.usedCount}
                {p.maxUses ? `/${p.maxUses}` : ""}  |  min {String(p.minSubtotal)}
                {p.expiresAt ? `  |  expires ${p.expiresAt.toLocaleString()}` : ""}
                {"  |  "}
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
