/**
 * Route-level loading shell — streamed during navigation so instant shells
 * always have a real placeholder.
 */
export default function Loading() {
  return (
    <div
      className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6 lg:px-8"
      aria-busy="true"
      aria-label="Loading page"
    >
      <div className="mb-6 h-10 w-64 animate-pulse rounded-lg bg-surface" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-lg bg-surface" />
        ))}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(300px,340px)_1fr]">
        <div className="h-[420px] animate-pulse rounded-lg bg-surface" />
        <div className="h-[420px] animate-pulse rounded-lg bg-surface" />
      </div>
    </div>
  );
}
