"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CtaLink } from "@/components/ui/cta";
import { cn } from "@/lib/cn";

interface Check {
  id: string;
  label: string;
  status: "pass" | "fail" | "warn";
  detail: string;
}

interface SelftestDTO {
  ok: boolean;
  checks: Check[];
  at: number;
}

/**
 * Live function-status matrix — polls /api/selftest and reports every backend
 * function as pass / fail / warn with real evidence. This is the checkable
 * answer to "do all functions work": run it, look at it, any time.
 */
export function StatusPanel() {
  const [data, setData] = useState<SelftestDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const run = useCallback(() => {
    setLoading(true);
    fetch("/api/selftest", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error(`Selftest returned ${res.status}`);
        return res.json() as Promise<SelftestDTO>;
      })
      .then((dto) => {
        setData(dto);
        setError(null);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      run();
      const interval = setInterval(run, 30_000);
      intervalRef.current = interval;
    }, 0);
    return () => {
      clearTimeout(id);
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [run]);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12 md:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight md:text-[28px]">
            Function status
          </h1>
          <p className="mt-1.5 max-w-xl text-[13px] text-ink-muted">
            Every backend function, checked live against its real dependency — engine,
            snapshot integrity, quote flow, admin gate, onchain reads, mirror feed.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={run}
            className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted transition-colors duration-100 hover:text-ink"
          >
            {loading ? "running…" : "re-run"}
          </button>
        </div>
      </header>

      {error && (
        <p role="alert" className="mt-6 rounded-lg border border-pruned/30 bg-pruned/5 px-4 py-3 font-mono text-[12px] text-pruned">
          {error}
        </p>
      )}

      {data && (
        <>
          <p
            className={cn(
              "mt-6 rounded-lg border px-4 py-3 font-mono text-[12px]",
              data.ok
                ? "border-phosphor/40 bg-phosphor-dim/40 text-phosphor"
                : "border-amber/40 bg-amber/5 text-amber",
            )}
          >
            {data.ok
              ? "All critical functions passing."
              : "One or more critical functions failing — details below."}{" "}
            <span className="text-ink-muted">checked at {new Date(data.at * 1000).toISOString()}</span>
          </p>
          <ul className="mt-4 overflow-hidden rounded-lg border border-edge">
            {data.checks.map((c, i) => (
              <li
                key={c.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 px-4 py-3.5",
                  i > 0 && "border-t border-edge",
                )}
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2.5 text-[13px] font-medium text-ink">
                    <span
                      className={cn(
                        "size-1.5 shrink-0 rounded-full",
                        c.status === "pass" ? "bg-phosphor" : c.status === "fail" ? "bg-pruned" : "bg-amber",
                      )}
                      aria-hidden
                    />
                    {c.label}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted">{c.detail}</p>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em]",
                    c.status === "pass"
                      ? "border-phosphor/40 text-phosphor"
                      : c.status === "fail"
                        ? "border-pruned/40 text-pruned"
                        : "border-amber/40 text-amber",
                  )}
                >
                  {c.status}
                </span>
              </li>
            ))}
          </ul>
          <CtaLink href="/floor" variant="outline" size="sm">
            Open the trading floor
          </CtaLink>
        </>
      )}
    </div>
  );
}
