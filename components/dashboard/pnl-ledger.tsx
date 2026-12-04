"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { EnsName, ExplorerLink, PnlValue } from "@/components/ui/ledger";
import { formatUtc, truncateMid } from "@/lib/format";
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

/** P&L ledger — one calm line per event; detail on hover, tx one click away. */
export function PnlLedger({
  events,
  className,
}: {
  events: HcsLedgerEvent[];
  className?: string;
}) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const rows = useMemo(
    () => events.filter((e) => matches(filter, e)).slice(0, 50),
    [events, filter],
  );

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex items-center gap-1 border-b border-edge px-4 py-2.5" role="group" aria-label="Ledger filters">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={cn(
              "rounded-md px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors duration-100",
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
          {rows.map((e) => {
            const isNeutral = e.kind === "DECISION" || e.kind.startsWith("EVOLUTION");
            return (
              <li
                key={`${e.seq}-${e.ts}-${e.txRef}`}
                title={e.note}
                className="group grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 transition-colors duration-100 hover:bg-elevated/70"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className={cn("w-14 shrink-0 font-mono text-[10px] font-semibold tracking-[0.1em]", KIND_TONE[e.kind])}>
                    {KIND_LABEL[e.kind]}
                  </span>
                  <EnsName name={`${e.agentId}.darwindesk.eth`} className="hidden text-[12px] sm:inline" />
                  <span className="truncate font-mono text-[11px] text-ink-muted md:hidden">
                    {e.agentId}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-4">
                  <span className="hidden font-mono text-[10px] text-ink-muted tabular-nums md:inline">
                    {formatUtc(e.ts)}
                  </span>
                  <PnlValue
                    micros={isNeutral ? 0n : BigInt(e.amountMicroUsd)}
                    context="compact"
                    className={cn("w-24 text-right text-[12px]", isNeutral && "text-ink-muted")}
                  />
                  <ExplorerLink network={e.txNetwork} txRef={truncateMid(e.txRef, 6, 3)} className="w-16 justify-end" />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function EmptyLedger() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
        No events match this filter
      </p>
      <p className="text-[13px] text-ink-muted">
        Revenue lands the moment an external agent pays a quote.
      </p>
    </div>
  );
}
