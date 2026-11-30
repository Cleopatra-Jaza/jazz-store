"use client";

export default function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-full bg-accent px-4 py-1.5 text-sm text-white hover:bg-accent-hover"
    >
      Print slip
    </button>
  );
}