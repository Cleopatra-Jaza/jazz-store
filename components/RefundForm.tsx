"use client";

import { useActionState, useState } from "react";
import { createRefund } from "@/app/admin/actions";
import { formatPrice } from "@/data/products";

interface RefundFormProps {
  orderId: string;
  remainingCents: number;
  hasRestocked: boolean;
}

export default function RefundForm({
  orderId,
  remainingCents,
  hasRestocked,
}: RefundFormProps) {
  const [state, formAction, pending] = useActionState(createRefund, null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState(false);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="orderId" value={orderId} />
      <p className="text-sm text-muted-foreground">
        Refundable balance: {formatPrice(remainingCents / 100)}
      </p>
      <div>
        <label htmlFor="refund-amount" className="text-sm font-medium text-foreground">
          Amount (LKR)
        </label>
        <input
          id="refund-amount"
          name="amount"
          type="text"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="mt-1 w-full rounded-xl border border-border bg-surface px-4 py-2 text-foreground"
        />
      </div>
      <div>
        <label htmlFor="refund-reason" className="text-sm font-medium text-foreground">
          Reason (optional)
        </label>
        <textarea
          id="refund-reason"
          name="reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={200}
          rows={2}
          className="mt-1 w-full rounded-xl border border-border bg-surface px-4 py-2 text-foreground"
        />
        <span className="text-xs text-muted-foreground">{reason.length}/200</span>
      </div>
      {!hasRestocked && (
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            name="restock"
            checked={restock}
            onChange={(e) => setRestock(e.target.checked)}
          />
          Return ALL order items to stock (only once per order)
        </label>
      )}
      {state && (
        <p role="alert" aria-live="polite" className="text-sm text-red-500">
          {state}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-accent px-4 py-1.5 text-sm text-white hover:bg-accent-hover disabled:opacity-60"
      >
        {pending ? "Refunding..." : "Create refund"}
      </button>
    </form>
  );
}