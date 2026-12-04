"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { EnsName, ExplorerLink, PnlValue } from "@/components/ui/ledger";
import { NetworkBadge } from "@/components/ui/badge";
import { formatAgo, formatUsdcSigned, truncateMid } from "@/lib/format";
import type { HcsLedgerEvent, LedgerKind } from "@/lib/fleet";

const KIND_TONE: Record<LedgerKind, string> = {
  REVENUE_X402: "text-phosphor",
  REVENUE_DEFI: "text-phosphor",
  COST_INFERENCE: "text-amber",
  COST_GAS: "text-amber",
  DECISION: "text-evm",
  EVOLUTION_PRUNE: "text-pruned",
  EVOLUTION_SPAWN: "text-phosphor",
};

const KIND_LABEL: Record<LedgerKind, string> = {
  REVENUE_X402: "X402",
  REVENUE_DEFI: "DEFI",
  COST_INFERENCE: "INFER",
  COST_GAS: "GAS",
  DECISION: "DECIDE",
  EVOLUTION_PRUNE: "PRUNE",
  EVOLUTION_SPAWN: "SPAWN",
};

const FILTERS = [
  { key: "all", label: "All" },
  { key: "revenue", label: "Revenue" },
  { key: "costs", label: "Costs" },
  { key: "decisions", label: "Decisions" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

function matches(filter: FilterKey, e: HcsLedgerEvent): boolean {
  if (filter === "revenue") return e.kind === "REVENUE_X402" || e.kind === "REVENUE_DEFI";
  if (filter === "costs") return e.kind === "COST_INFERENCE" || e.kind === "COST_GAS";
  if (filter === "decisions") return e.kind === "DECISION" || e.kind.startsWith("EVOLUTION");
  return true;
}

/** P&L ledger — spec §7.3 panel 3a. Every row carries its network badge + explorer link. */
export function PnlLedger({
  events,
  now,
  className,
}: {
  events: HcsLedgerEvent[];
  now: number;
  className?: string;
}) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const rows = useMemo(
    () => events.filter((e) => matches(filter, e)).slice(0, 60),
    [events, filter],
  );

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex items-center gap-1 border-b border-edge px-3 py-2" role="group" aria-label="Ledger filters">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={cn(
              "rounded-md px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors duration-100",
              filter === f.key
                ? "bg-elevated text-phosphor"
                : "text-ink-muted hover:bg-elevated hover:text-ink",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyLedger />
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-edge overflow-y-auto">
          {rows.map((e) => (
            <li key={`${e.seq}-${e.ts}-${e.txRef}`} className="group">
              <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-3.5 py-2.5 transition-colors duration-100 group-hover:bg-elevated/70 max-md:px-3">
                {/* time + seq */}
                <div className="flex w-24 shrink-0 flex-col font-mono text-[10px] text-ink-muted max-md:w-20">
                  <span className="tabular-nums">{formatAgo(e.ts, now)}</span>
                  <span>#{e.seq}</span>
                </div>

                {/* agent + note */}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className={cn("font-mono text-[10px] font-semibold tracking-[0.1em]", KIND_TONE[e.kind])}>
                      {KIND_LABEL[e.kind]}
                    </span>
                    <EnsName name={`${e.agentId}.darwindesk.eth`} className="text-[12px]" />
                    <NetworkBadge network={e.txNetwork} className="max-md:hidden" />
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted">{e.note}</p>
                </div>

                {/* amount + tx */}
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <PnlValue
                    micros={e.kind === "DECISION" || e.kind.startsWith("EVOLUTION") ? 0n : BigInt(e.amountMicroUsd)}
                    context="detailed"
                    className={cn(
                      "text-[12px]",
                      (e.kind === "DECISION" || e.kind.startsWith("EVOLUTION")) && "text-ink-muted",
                    )}
                  />
                  <ExplorerLink network={e.txNetwork} txRef={truncateMid(e.txRef, 8, 4)}>
                    {truncateMid(e.txRef, 8, 4)}
                  </ExplorerLink>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function EmptyLedger() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
        No events match this filter
      </p>
      <p className="text-[12px] text-ink-muted">
        Revenue lands the moment an external agent pays a quote.
      </p>
    </div>
  );
}
