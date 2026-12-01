"use client";

import { useRef, useState } from "react";

interface ImageUploadProps {
  targetInputId: string;
}

export default function ImageUpload({ targetInputId }: ImageUploadProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  async function handleUpload() {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Choose a file first.");
      return;
    }
    setPending(true);
    setError(null);
    setStatus("Uploading...");
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: form });
      if (!res.ok) {
        let msg = "Upload failed.";
        if (res.status === 503) msg = "Image upload is not configured.";
        else if (res.status === 413) msg = "File too large.";
        else if (res.status === 415) msg = "Unsupported file type.";
        setError(msg);
        setStatus(null);
        return;
      }
      const data = await res.json();
      if (!data?.url) {
        setError("Upload failed.");
        setStatus(null);
        return;
      }
      const input = document.getElementById(targetInputId) as HTMLInputElement | null;
      if (input) {
        input.value = data.url;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
      setPreview(data.url);
      setStatus("Uploaded.");
    } catch {
      setError("Upload failed.");
      setStatus(null);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium text-foreground">Upload image</label>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="text-sm text-foreground"
      />
      <button
        type="button"
        onClick={handleUpload}
        disabled={pending}
        className="w-fit rounded-full bg-accent px-4 py-1.5 text-sm text-white hover:bg-accent-hover disabled:opacity-60"
      >
        {pending ? "Uploading..." : "Upload"}
      </button>
      {status && (
        <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-500">
          {error}
        </p>
      )}
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="Uploaded preview" className="h-20 w-20 rounded object-cover" />
      )}
    </div>
  );
}