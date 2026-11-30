import { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Activity | Admin",
  robots: { index: false, follow: false },
};

async function ActivityContent() {
  if (!(await isAdmin())) redirect("/admin/login");

  const rows = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <main className="min-h-[85vh] pt-10 pb-20 px-6 lg:px-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-foreground font-display mb-6">
          Activity log
        </h1>
        {rows.length === 0 ? (
          <p className="text-muted-foreground">No activity yet.</p>
        ) : (
          <ul className="space-y-2">
            {rows.map((r) => (
              <li
                key={r.id}
                className="rounded-2xl border border-border bg-surface p-4 text-sm"
              >
                <p className="text-foreground font-medium">
                  {r.createdAt.toLocaleString("en-GB", { timeZone: "Asia/Colombo" })}
                  {" — "}
                  {r.action}
                </p>
                <p className="text-muted-foreground">
                  {r.entityType} · {r.entityId}
                </p>
                {r.details && (
                  <p className="text-muted-foreground">{r.details}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}

export default function AdminActivityPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading activity...</p>}>
      <ActivityContent />
    </Suspense>
  );
}