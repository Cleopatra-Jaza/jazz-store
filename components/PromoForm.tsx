"use client";

import { useActionState, useState } from "react";
import { createPromo } from "@/app/admin/actions";

export default function PromoForm() {
  const [state, formAction, pending] = useActionState(createPromo, null);
  const [code, setCode] = useState("");

  return (
    <form action={formAction} className="mb-8 space-y-3 rounded-2xl border border-border bg-surface p-5">
      {state && (
        <p role="alert" aria-live="polite" className="text-sm text-red-500">
          {state}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="text-sm text-foreground" htmlFor="code">Code</label>
          <input id="code" name="code" required maxLength={32} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-foreground" />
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
      <button type="submit" disabled={pending} className="rounded-full bg-accent px-4 py-1.5 text-sm text-white hover:bg-accent-hover disabled:opacity-60">
        {pending ? "Creating..." : "Create promo"}
      </button>
    </form>
  );
}