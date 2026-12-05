"use client";

import { FlashValue } from "@/components/ui/flash-value";
import { CopyButton } from "@/components/ui/copy-button";
import { formatUsdcSigned } from "@/lib/format";
import type { FleetDTO } from "@/hooks/use-fleet";

/**
 * Top KPI bar — the four numbers that matter, roomy and calm. Net P&L at
 * 4 decimals ($0.0000) per the product spec; values come from /api/fleet.
 */
export function KpiBar({ fleet, decisionCount }: { fleet: FleetDTO; decisionCount: number }) {
  const netPnl = Number(BigInt(fleet.totals.netPnlMicroUsd)) / 1_000_000;
  const usd4 = (v: number) =>
    `${v < 0 ? "-" : "+"}$${Math.abs(v).toLocaleString("en-US", {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    })}`;

  const activeCount = fleet.agents.filter((s) => s.agent.status === "ACTIVE").length;
  const prunedCount = fleet.agents.filter((s) => s.agent.status === "PRUNED").length;

  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <div className="rounded-lg border border-edge bg-surface p-5">
        <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          Fleet net P&L · ep {fleet.epoch}
        </dt>
        <dd
          className={`mt-2.5 text-[22px] font-semibold leading-none ${
            netPnl >= 0 ? "text-phosphor" : "text-pruned"
          }`}
        >
          <FlashValue value={netPnl} render={(v) => usd4(v)} />
        </dd>
        <p className="mt-2.5 text-[11px] text-ink-muted">
          Revenue − inference − gas, epoch {fleet.epoch}
        </p>
      </div>

      <div className="rounded-lg border border-edge bg-surface p-5">
        <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          External x402 revenue
        </dt>
        <dd className="mt-2.5 text-[22px] font-semibold leading-none text-ink">
          {formatUsdcSigned(BigInt(fleet.externalRevenueMicroUsd), "detailed")}
        </dd>
        <p className="mt-2.5 text-[11px] text-ink-muted">Non-builder counterparties only</p>
      </div>

      <div className="rounded-lg border border-edge bg-surface p-5">
        <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          Fleet status
        </dt>
        <dd className="mt-2.5 flex items-baseline gap-2 text-[22px] font-semibold leading-none">
          <span className="text-phosphor tabular-nums">{activeCount}</span>
          <span className="text-ink-muted text-base">active</span>
          <span className="text-pruned tabular-nums">{prunedCount}</span>
          <span className="text-ink-muted text-base">pruned</span>
        </dd>
        <p className="mt-2.5 text-[11px] text-ink-muted">{decisionCount} decisions replayed</p>
      </div>

      <div className="rounded-lg border border-edge bg-surface p-5">
        <dt className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          Deterministic state hash
          <CopyButton value={fleet.stateHash} label="state hash" className="size-6" />
        </dt>
        <dd className="mt-2.5 font-mono text-[22px] font-semibold leading-none text-ink">
          {fleet.stateHash.slice(0, 10)}…{fleet.stateHash.slice(-4)}
        </dd>
        <p className="mt-2.5 text-[11px] text-ink-muted">sha256 of the canonical snapshot</p>
      </div>
    </dl>
  );
}
