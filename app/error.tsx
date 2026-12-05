"use client";

import { CtaButton, CtaLink } from "@/components/ui/cta";

/**
 * Root error boundary — every unexpected render error gets a real recovery
 * path (retry) instead of a white screen.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-pruned">
        Something broke on our side
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight md:text-4xl">
        This view failed to render.
      </h1>
      <p className="mt-3 max-w-md text-[14px] leading-relaxed text-ink-muted">
        The error was captured client-side. Retry the view — the fleet data itself keeps
        coming from the server, so nothing onchain was touched.
      </p>
      {error.digest && (
        <p className="mt-2 font-mono text-[11px] text-ink-muted">digest {error.digest}</p>
      )}
      <div className="mt-8 flex gap-3">
        <CtaButton onClick={reset}>Try again</CtaButton>
        <CtaLink href="/" variant="outline">
          Back to the surface
        </CtaLink>
      </div>
    </div>
  );
}
