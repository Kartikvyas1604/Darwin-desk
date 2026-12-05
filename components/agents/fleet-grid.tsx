"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { StatusBadge } from "@/components/ui/badge";
import { EnsName, PnlValue } from "@/components/ui/ledger";
import { Reveal } from "@/components/motion/reveal";
import { STRATEGY_META } from "@/lib/fleet-meta";
import { formatPercent, formatUsdcAbsolute } from "@/lib/format";
import type { AgentSnapshotDTO } from "@/hooks/use-fleet";

const FILTERS = ["all", "active", "pruned"] as const;
type Filter = (typeof FILTERS)[number];

/** Fleet directory — filterable grid of agent cards, driven by /api data. */
export function FleetGrid({ snapshots }: { snapshots: AgentSnapshotDTO[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const rows = snapshots.filter((s) =>
    filter === "all" ? true : filter === "active" ? s.agent.status !== "PRUNED" : s.agent.status === "PRUNED",
  );

  return (
    <div>
      <div className="flex items-center gap-1" role="group" aria-label="Fleet filter">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={cn(
              "rounded-md px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors duration-100 max-md:h-10",
              filter === f ? "bg-surface text-phosphor" : "text-ink-muted hover:bg-surface hover:text-ink",
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="mt-6 rounded-lg border border-edge bg-surface px-6 py-12 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
            No agents in this state
          </p>
          <p className="mt-2 text-[13px] text-ink-muted">
            Pruned agents appear here after an Evolution Epoch sweeps them.
          </p>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((s, i) => (
            <li key={s.agent.agentId}>
              <Reveal delay={Math.min(i * 0.06, 0.3)}>
                <AgentCard snapshot={s} />
              </Reveal>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AgentCard({ snapshot }: { snapshot: AgentSnapshotDTO }) {
  const { agent } = snapshot;
  const pruned = agent.status === "PRUNED";

  return (
    <Link
      href={`/agents/${agent.agentId}`}
      className={cn(
        "group flex h-full flex-col rounded-lg border bg-surface p-5 transition-colors duration-150 hover:border-edge-strong",
        pruned && "opacity-80 hover:opacity-100",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <EnsName name={agent.ensName} strikethrough={pruned} className="text-[14px]" />
        <StatusBadge status={agent.status} pulse />
      </div>

      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
        {STRATEGY_META[agent.strategyType].short} · gen {agent.generation} ·{" "}
        {STRATEGY_META[agent.strategyType].label}
      </p>

      <div className="mt-5 flex items-baseline justify-between gap-3">
        <PnlValue micros={BigInt(snapshot.netPnlMicroUsd)} context="detailed" className="text-xl font-semibold" />
        <span className="font-mono text-[11px] text-ink-muted">
          margin{" "}
          <span className={BigInt(snapshot.marginBps) >= 0n ? "text-phosphor" : "text-pruned"}>
            {formatPercent(BigInt(snapshot.marginBps))}
          </span>
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-edge pt-4 font-mono text-[11px]">
        <div>
          <dt className="text-[9px] uppercase tracking-[0.12em] text-ink-muted">x402 price</dt>
          <dd className="mt-1 text-ink">{formatUsdcAbsolute(BigInt(agent.x402QuotePriceMicroUsd), "detailed")}</dd>
        </div>
        <div>
          <dt className="text-[9px] uppercase tracking-[0.12em] text-ink-muted">swap cap</dt>
          <dd className="mt-1 text-ink">{formatUsdcAbsolute(BigInt(agent.maxSwapMicroUsd), "compact")}</dd>
        </div>
        <div>
          <dt className="text-[9px] uppercase tracking-[0.12em] text-ink-muted">account</dt>
          <dd className="mt-1 text-ink">{agent.hederaAccountId}</dd>
        </div>
      </dl>

      <span className="mt-4 inline-flex items-center gap-1.5 self-start font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted transition-colors duration-100 group-hover:text-phosphor">
        Open dossier
        <ArrowUpRight className="size-3 transition-transform duration-100 group-hover:-translate-y-px group-hover:translate-x-px" aria-hidden />
      </span>
    </Link>
  );
}
