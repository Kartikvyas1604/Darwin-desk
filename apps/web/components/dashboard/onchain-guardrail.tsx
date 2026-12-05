"use client";

import { useEffect, useState } from "react";
import { Check, X, ArrowUpRight } from "lucide-react";
import { NetworkBadge } from "@/components/ui/badge";
import { formatUsdcAbsolute } from "@/lib/format";
import type { HookStatusDTO } from "@/lib/server/hook";
import { SwapAuthPanel } from "@/components/dashboard/swapauth-panel";

/**
 * Onchain guardrail status — real reads from the deployed AgentGuardHook v2
 * via /api/hook (public RPC). Shows the live policy for every declared fleet
 * agent; nothing here is simulated. If an agent is not yet authorized on the
 * hook, that's displayed as the operational fact it is.
 */
export function OnchainGuardrail() {
  const [status, setStatus] = useState<HookStatusDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/hook", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error(`Hook API returned ${res.status}`);
        return res.json() as Promise<HookStatusDTO>;
      })
      .then((dto) => {
        if (!cancelled) {
          setStatus(dto);
          setError(dto.error);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message || "Hook API unreachable");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col gap-3 p-4 md:p-5" aria-busy="true">
        <div className="h-20 animate-pulse rounded-md bg-elevated/60" />
        <div className="h-32 animate-pulse rounded-md bg-elevated/60" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4 md:p-5">
      <p className="text-[12px] leading-relaxed text-ink-muted">
        Live reads from the deployed hook on Sepolia — owner, breaker parameters and each
        declared agent&apos;s policy, straight from the chain.
      </p>

      {error && (
        <p role="alert" className="rounded-md border border-amber/40 bg-amber/10 px-3 py-2 font-mono text-[11px] text-amber">
          {error}
        </p>
      )}

      {status && (
        <>
          <dl className="grid grid-cols-2 gap-3 font-mono text-[11px]">
            <div className="rounded-md border border-edge bg-elevated/60 px-3 py-2.5">
              <dt className="text-[9px] uppercase tracking-[0.12em] text-ink-muted">hook (v2)</dt>
              <dd className="mt-1 flex items-center gap-1.5 truncate text-ink">
                {status.address.slice(0, 10)}…{status.address.slice(-4)}
                <a
                  href={`https://sepolia.etherscan.io/address/${status.address}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-phosphor"
                  aria-label="Open hook on Etherscan"
                >
                  <ArrowUpRight className="size-3" aria-hidden />
                </a>
              </dd>
            </div>
            <div className="rounded-md border border-edge bg-elevated/60 px-3 py-2.5">
              <dt className="text-[9px] uppercase tracking-[0.12em] text-ink-muted">owner</dt>
              <dd className="mt-1 truncate text-ink">
                {status.owner ? `${status.owner.slice(0, 10)}…${status.owner.slice(-4)}` : "—"}
              </dd>
            </div>
            <div className="rounded-md border border-edge bg-elevated/60 px-3 py-2.5">
              <dt className="text-[9px] uppercase tracking-[0.12em] text-ink-muted">volatility breaker</dt>
              <dd className="mt-1 text-ink tabular-nums">
                {status.maxTickDeltaPerWindow} ticks / {status.volatilityWindowSec}s
              </dd>
            </div>
            <div className="rounded-md border border-edge bg-elevated/60 px-3 py-2.5">
              <dt className="text-[9px] uppercase tracking-[0.12em] text-ink-muted">chain</dt>
              <dd className="mt-1"><NetworkBadge network="SEPOLIA" /></dd>
            </div>
          </dl>

          <ul className="divide-y divide-edge rounded-md border border-edge">
            {status.agents.map((a) => (
              <li key={a.evmAddress} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                <span className="flex min-w-0 items-center gap-2">
                  {a.authorized ? (
                    <Check className="size-3.5 shrink-0 text-phosphor" strokeWidth={2.5} aria-hidden />
                  ) : (
                    <X className="size-3.5 shrink-0 text-pruned" strokeWidth={2.5} aria-hidden />
                  )}
                  <span className="truncate font-mono text-[10px] text-ink-muted" title={a.evmAddress}>
                    {a.evmAddress.slice(0, 10)}…{a.evmAddress.slice(-4)}
                  </span>
                </span>
                <span className="flex items-center gap-3 font-mono text-[10px]">
                  {a.authorized ? (
                    <>
                      <span className="text-ink-muted tabular-nums">
                        cap {formatUsdcAbsolute(BigInt(a.maxSwapAmount), "compact")}
                      </span>
                      <span className="text-ink-muted tabular-nums">
                        spent {formatUsdcAbsolute(BigInt(a.dailySpent), "compact")}
                      </span>
                    </>
                  ) : (
                    <span className="text-ink-muted">not authorized — owner sets policy</span>
                  )}
                  {a.pruned && (
                    <span className="rounded border border-pruned/40 px-1 text-pruned">pruned</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {!status && !error && <p className="text-[12px] text-ink-muted">No hook data yet.</p>}

      {/* The real SwapAuth signing + server verification loop */}
      {status && !status.error && (
        <SwapAuthPanel authorizedAgents={status.agents.filter((a) => a.authorized).map((a) => a.evmAddress)} />
      )}
    </div>
  );
}
