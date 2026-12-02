"use client";

import { useEffect } from "react";
import Button from "@/components/ui/Button";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error("Unhandled error", error.digest);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-full flex flex-col items-center justify-center px-6 py-24 text-center bg-background text-foreground">
        <h1 className="text-2xl font-bold">Something went wrong</h1>
        <p className="mt-2 text-muted-foreground">
          A pit stop is in order. Try that again.
        </p>
        <div className="mt-8">
          <Button variant="primary" size="lg" onClick={reset}>
            Try again
          </Button>
        </div>
      </body>
    </html>
  );
}