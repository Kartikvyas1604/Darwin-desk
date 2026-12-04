"use client";

import { CountUp } from "@/components/motion/count-up";
import { CopyButton } from "@/components/ui/copy-button";
import { formatUsdcAbsolute } from "@/lib/format";
import type { FleetSnapshot } from "@/lib/fleet";

/**
 * Top KPI bar — spec §7.3 panel 1. Net P&L renders at 4 decimals ($0.0000)
 * per the product spec; all figures are tabular monospace.
 */
export function KpiBar({
  snapshot,
  epoch,
  activeCount,
  prunedCount,
  decisionCount,
}: {
  snapshot: FleetSnapshot;
  epoch: number;
  activeCount: number;
  prunedCount: number;
  decisionCount: number;
}) {
  const usd4 = (v: number) =>
    `${v < 0 ? "-" : "+"}$${Math.abs(v).toLocaleString("en-US", {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    })}`;

  const netPnl = Number(snapshot.totals.netPnlMicroUsd) / 1_000_000;

  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-edge bg-edge md:grid-cols-3 xl:grid-cols-6">
      <div className="bg-surface p-3.5">
        <dt className="font-mono text-[10px] uppercase tracking-[0.13em] text-ink-muted">
          Fleet net P&L · thru ep {epoch}
        </dt>
        <dd className="mt-1.5 text-lg font-semibold">
          <CountUp
            key={snapshot.totals.netPnlMicroUsd.toString()}
            value={netPnl}
            format={usd4}
            duration={0.6}
            className={netPnl >= 0 ? "text-phosphor" : "text-pruned"}
          />
        </dd>
      </div>

      <div className="bg-surface p-3.5">
        <dt className="font-mono text-[10px] uppercase tracking-[0.13em] text-ink-muted">
          External x402 revenue
        </dt>
        <dd className="mt-1.5 text-lg font-semibold text-ink">
          {formatUsdcAbsolute(snapshot.externalRevenueMicroUsd, "compact")}
        </dd>
      </div>

      <div className="bg-surface p-3.5">
        <dt className="font-mono text-[10px] uppercase tracking-[0.13em] text-ink-muted">
          Active / pruned
        </dt>
        <dd className="mt-1.5 flex items-baseline gap-1.5 text-lg font-semibold">
          <span className="text-phosphor tabular-nums">{activeCount}</span>
          <span className="text-ink-muted">/</span>
          <span className="text-pruned tabular-nums">{prunedCount}</span>
        </dd>
      </div>

      <div className="bg-surface p-3.5">
        <dt className="font-mono text-[10px] uppercase tracking-[0.13em] text-ink-muted">
          Gross revenue
        </dt>
        <dd className="mt-1.5 text-lg font-semibold text-ink">
          {formatUsdcAbsolute(snapshot.totals.grossRevenueMicroUsd, "compact")}
        </dd>
      </div>

      <div className="bg-surface p-3.5">
        <dt className="font-mono text-[10px] uppercase tracking-[0.13em] text-ink-muted">
          Total cost
        </dt>
        <dd className="mt-1.5 text-lg font-semibold text-ink">
          −{formatUsdcAbsolute(snapshot.totals.totalCostMicroUsd, "compact")}
        </dd>
      </div>

      <div className="bg-surface p-3.5">
        <dt className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.13em] text-ink-muted">
          State hash
          <CopyButton value={snapshot.stateHash} label="state hash" className="size-6" />
        </dt>
        <dd className="mt-1.5 flex items-baseline gap-2 text-lg font-semibold">
          <span className="font-mono text-ink">{snapshot.stateHash}</span>
        </dd>
        <p className="mt-0.5 font-mono text-[10px] text-ink-muted">
          {decisionCount} decisions replayed
        </p>
      </div>
    </dl>
  );
}
