"use client";

import { useActionState, useState } from "react";
import { cancelOrderByToken } from "@/app/order/[token]/actions";

interface CancelOrderFormProps {
  token: string;
}

export default function CancelOrderForm({ token }: CancelOrderFormProps) {
  const [state, formAction, pending] = useActionState(cancelOrderByToken, null);
  const [confirming, setConfirming] = useState(false);

  if (state === null && !confirming) {
    // initial
  }

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="token" value={token} />
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="rounded-full border border-red-500 px-4 py-1.5 text-sm text-red-500 hover:bg-red-500/10"
        >
          Cancel my order
        </button>
      ) : (
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={pending}
            className="rounded-full bg-red-500 px-4 py-1.5 text-sm text-white hover:bg-red-600 disabled:opacity-60"
          >
            {pending ? "Cancelling..." : "Yes, cancel"}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            disabled={pending}
            className="rounded-full border border-border px-4 py-1.5 text-sm text-foreground hover:bg-surface"
          >
            Keep order
          </button>
        </div>
      )}
      {state && (
        <p role="alert" aria-live="polite" className="text-sm text-red-500">
          {state}
        </p>
      )}
    </form>
  );
}