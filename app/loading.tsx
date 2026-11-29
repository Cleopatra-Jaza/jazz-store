export default function Loading() {
  return (
    <main
      className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center"
      aria-busy="true"
      aria-live="polite"
    >
      <p className="text-muted-foreground">Loading...</p>
    </main>
  );
}