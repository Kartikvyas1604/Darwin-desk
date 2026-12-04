"use client";

import { CountUp } from "@/components/motion/count-up";
import { Reveal } from "@/components/motion/reveal";
import { CopyButton } from "@/components/ui/copy-button";

const usd4 = (v: number) =>
  `${v < 0 ? "-" : "+"}$${Math.abs(v).toLocaleString("en-US", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  })}`;

const usd2 = (v: number) =>
  `$${Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const CELLS = [
  {
    label: "Fleet net P&L · thru ep 12",
    sub: "Revenue − inference − gas, HCS-derived",
    tone: "pnl" as const,
  },
  {
    label: "External x402 revenue",
    sub: "Non-builder counterparties only",
    tone: "plain" as const,
  },
  {
    label: "Active / pruned agents",
    sub: "ENSv2 subtree *.darwindesk.eth",
    tone: "count" as const,
  },
  {
    label: "Deterministic state hash",
    sub: "Replay-verified via mirror node",
    tone: "hash" as const,
  },
] as const;

/**
 * Hero KPI strip. Client island so figures can count up — data arrives as
 * serializable strings from the server snapshot (hydration-safe).
 */
export function HeroKpis({
  netPnlMicroUsd,
  externalRevenueMicroUsd,
  active,
  pruned,
  stateHash,
}: {
  netPnlMicroUsd: string;
  externalRevenueMicroUsd: string;
  active: number;
  pruned: number;
  stateHash: string;
}) {
  const netPnl = Number(netPnlMicroUsd) / 1_000_000;
  const externalRevenue = Number(externalRevenueMicroUsd) / 1_000_000;

  return (
    <Reveal delay={0.35} className="mt-14 lg:max-w-2xl">
      <dl className="grid grid-cols-2 overflow-hidden rounded-lg border border-edge bg-surface/80 backdrop-blur-sm md:grid-cols-4">
        <div className="col-span-1 border-b border-edge p-4 md:border-b-0 md:border-r">
          <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
            {CELLS[0].label}
          </dt>
          <dd className="mt-2 text-xl font-semibold md:text-2xl">
            <CountUp
              value={netPnl}
              format={usd4}
              className={netPnl >= 0 ? "text-phosphor" : "text-pruned"}
            />
          </dd>
          <p className="mt-1.5 text-[11px] leading-snug text-ink-muted">{CELLS[0].sub}</p>
        </div>

        <div className="col-span-1 border-b border-edge p-4 md:border-b-0 md:border-r">
          <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
            {CELLS[1].label}
          </dt>
          <dd className="mt-2 text-xl font-semibold md:text-2xl">
            <CountUp value={externalRevenue} format={usd2} className="text-ink" />
          </dd>
          <p className="mt-1.5 text-[11px] leading-snug text-ink-muted">{CELLS[1].sub}</p>
        </div>

        <div className="col-span-1 border-b border-edge p-4 md:border-r">
          <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
            {CELLS[2].label}
          </dt>
          <dd className="mt-2 flex items-baseline gap-1.5 text-xl font-semibold md:text-2xl">
            <span className="text-phosphor">
              <CountUp value={active} format={(v) => String(Math.round(v))} />
            </span>
            <span className="text-ink-muted">/</span>
            <span className="text-pruned">
              <CountUp value={pruned} format={(v) => String(Math.round(v))} />
            </span>
          </dd>
          <p className="mt-1.5 text-[11px] leading-snug text-ink-muted">{CELLS[2].sub}</p>
        </div>

        <div className="col-span-1 p-4">
          <dt className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
            {CELLS[3].label}
            <CopyButton value={stateHash} label="state hash" />
          </dt>
          <dd className="mt-2 font-mono text-xl font-semibold text-ink md:text-2xl">
            {stateHash}
          </dd>
          <p className="mt-1.5 text-[11px] leading-snug text-ink-muted">{CELLS[3].sub}</p>
        </div>
      </dl>
    </Reveal>
  );
}
