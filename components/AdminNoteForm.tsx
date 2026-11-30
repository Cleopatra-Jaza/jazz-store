"use client";

import { useState } from "react";
import { updateAdminNote } from "@/app/admin/actions";

interface AdminNoteFormProps {
  orderId: string;
  initialNote: string | null;
}

export default function AdminNoteForm({ orderId, initialNote }: AdminNoteFormProps) {
  const [note, setNote] = useState(initialNote ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    if (note.length > 1000) {
      setError("Note must be 1000 characters or fewer.");
      return;
    }
    setPending(true);
    try {
      const form = new FormData(e.currentTarget);
      await updateAdminNote(form);
    } catch {
      setError("Could not save note. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <label htmlFor={`admin-note-${orderId}`} className="text-sm font-medium text-foreground">
        Internal note
      </label>
      <textarea
        id={`admin-note-${orderId}`}
        name="note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={1000}
        rows={3}
        className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent"
      />
      <input type="hidden" name="orderId" value={orderId} />
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{note.length}/1000</span>
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-accent px-4 py-1.5 text-sm text-white hover:bg-accent-hover disabled:opacity-60"
        >
          {pending ? "Saving..." : "Save note"}
        </button>
      </div>
      {error && (
        <p role="alert" aria-live="polite" className="text-sm text-red-500">
          {error}
        </p>
      )}
    </form>
  );
}