import Link from "next/link";
import { Check, X, ExternalLink } from "lucide-react";
import { cn } from "@/lib/cn";
import { StatusBadge } from "@/components/ui/badge";
import { formatUsdcSigned, formatUsdcAbsolute } from "@/lib/format";
import type { FleetDTO } from "@/lib/server/store";
type PreviewFleet = Omit<FleetDTO, "source"> & { source: string };

/**
 * FloorPreview — the homepage "product image": a framed miniature of the
 * Evolutionary Trading Floor (KPIs, ENSv2 tree, ledger, guardrail verdicts).
 * Server-rendered from the same engine snapshot as everything else, linked
 * to /floor so "look at the homepage → understand the product".
 */
export function FloorPreview({ fleet }: { fleet: PreviewFleet }) {
  const active = fleet.agents.filter(
    (s) => s.agent.status === "ACTIVE" && BigInt(s.netPnlMicroUsd) >= BigInt(s.agent.survivalFloorMicroUsd),
  );
  const failing = fleet.agents.filter(
    (s) => s.agent.status === "ACTIVE" && BigInt(s.netPnlMicroUsd) < BigInt(s.agent.survivalFloorMicroUsd),
  );
  const pruned = fleet.agents.filter((s) => s.agent.status === "PRUNED");
  const tree = [...active.slice(0, 3), ...failing, ...pruned].slice(0, 5);
  const ledgerRows = fleet.auditTrail
    .filter((e) => e.kind !== "DECISION")
    .slice(0, 4);

  return (
    <Link
      href="/floor"
      aria-label="Open the live Evolutionary Trading Floor"
      className="group block overflow-hidden rounded-xl border border-edge bg-surface shadow-[0_0_0_1px_rgba(59,240,139,0.04),0_24px_60px_-24px_rgba(0,0,0,0.7)] transition-all duration-200 ease-out hover:border-phosphor/40 hover:shadow-[0_0_0_1px_rgba(59,240,139,0.12),0_28px_70px_-24px_rgba(0,0,0,0.75)] motion-safe:transition-all motion-safe:hover:-translate-y-1"
    >
      {/* Browser chrome */}
      <div className="flex items-center gap-2 border-b border-edge bg-elevated px-3.5 py-2.5">
        <span className="flex gap-1.5" aria-hidden>
          <span className="size-2 rounded-full bg-pruned/70" />
          <span className="size-2 rounded-full bg-amber/70" />
          <span className="size-2 rounded-full bg-phosphor/70" />
        </span>
        <span className="truncate font-mono text-[10px] tracking-[0.08em] text-ink-muted">
          floor.darwindesk.eth
        </span>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-edge px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-ink-muted">
            <span className={cn("size-1.5 rounded-full", fleet.source === "desk-server" ? "bg-phosphor" : "bg-amber")} aria-hidden />
            {fleet.source === "desk-server" ? "live" : "snapshot"}
          </span>
      </div>

      {/* KPI cells */}
      <div className="grid grid-cols-3 gap-px border-b border-edge bg-edge">
        <div className="bg-surface px-3 py-2.5">
          <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-ink-muted">fleet net P&L</p>
          <p className="mt-0.5 font-mono text-[13px] font-semibold text-phosphor tabular-nums">
            {formatUsdcSigned(BigInt(fleet.totals.netPnlMicroUsd), "detailed", 4)}
          </p>
        </div>
        <div className="bg-surface px-3 py-2.5">
          <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-ink-muted">x402 revenue</p>
          <p className="mt-0.5 font-mono text-[13px] font-semibold text-ink">
            {formatUsdcAbsolute(BigInt(fleet.externalRevenueMicroUsd), "compact")}
          </p>
        </div>
        <div className="bg-surface px-3 py-2.5">
          <p className="font-mono text-[8px] uppercase tracking-[0.12em] text-ink-muted">active/pruned</p>
          <p className="mt-0.5 font-mono text-[13px] font-semibold tabular-nums">
            <span className="text-phosphor">{active.length}</span>
            <span className="text-ink-muted">/</span>
            <span className="text-pruned">{pruned.length}</span>
          </p>
        </div>
      </div>

      {/* Tree + ledger */}
      <div className="grid grid-cols-[1fr_1.25fr] gap-px bg-edge">
        <div className="bg-surface px-3 py-3 max-md:hidden">
          <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-ink-muted">
            *.darwindesk.eth
          </p>
          <ul className="mt-2 space-y-1.5 border-l border-edge pl-2">
            {tree.map((s) => {
              const isPruned = s.agent.status === "PRUNED";
              const isFailing =
                s.agent.status === "ACTIVE" &&
                BigInt(s.netPnlMicroUsd) < BigInt(s.agent.survivalFloorMicroUsd);
              return (
                <li key={s.agent.agentId} className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "flex min-w-0 items-center gap-1.5 font-mono text-[9px]",
                      isPruned && "text-pruned line-through decoration-pruned/50",
                    )}
                  >
                    <span
                      className={cn(
                        "size-1 shrink-0 rounded-full",
                        isPruned ? "bg-pruned" : isFailing ? "bg-amber" : "bg-phosphor",
                      )}
                      aria-hidden
                    />
                    <span className="truncate text-ink">{s.agent.agentId}</span>
                  </span>
                  <span className="font-mono text-[8px] text-ink-muted">gen {s.agent.generation}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="bg-surface px-3 py-3">
          <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-ink-muted">
            HCS ledger · {fleet.source === "desk-server" ? "live" : "snapshot"}
          </p>
          <ul className="mt-2 space-y-1.5">
            {ledgerRows.map((e) => (
              <li key={`${e.seq}-${e.txRef}`} className="flex items-center justify-between gap-2 font-mono text-[9px]">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={cn(
                      "shrink-0 rounded border px-1 py-px text-[8px]",
                      (e.kind === "REVENUE_X402" || e.kind === "REVENUE_DEFI") && "border-phosphor/40 text-phosphor",
                      (e.kind === "COST_INFERENCE" || e.kind === "COST_GAS") && "border-amber/40 text-amber",
                      e.kind === "EVOLUTION_PRUNE" && "border-pruned/40 text-pruned",
                      e.kind === "EVOLUTION_SPAWN" && "border-phosphor/40 text-phosphor",
                    )}
                  >
                    {e.kind === "REVENUE_X402"
                      ? "X402"
                      : e.kind === "REVENUE_DEFI"
                        ? "DEFI"
                        : e.kind === "COST_INFERENCE"
                          ? "INFER"
                          : e.kind === "COST_GAS"
                            ? "GAS"
                            : e.kind === "EVOLUTION_PRUNE"
                              ? "PRUNE"
                              : "SPAWN"}
                  </span>
                  <span className="truncate text-ink-muted">{e.agentId}</span>
                </span>
                <span
                  className={cn(
                    "shrink-0 tabular-nums",
                    BigInt(e.amountMicroUsd) === 0n
                      ? "text-ink-muted"
                      : BigInt(e.amountMicroUsd) > 0n
                        ? "text-phosphor"
                        : "text-amber",
                  )}
                >
                  {formatUsdcSigned(BigInt(e.amountMicroUsd), "compact")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Guardrail + epoch */}
      <div className="flex items-center justify-between gap-3 border-t border-edge px-3.5 py-2.5">
        <div className="flex items-center gap-2.5 font-mono text-[9px]">
          <span className="flex items-center gap-1 text-phosphor">
            <Check className="size-3" strokeWidth={2.5} aria-hidden /> allowed
          </span>
          <span className="flex items-center gap-1 text-pruned">
            <X className="size-3" strokeWidth={2.5} aria-hidden /> reverted
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-phosphor px-2.5 py-1 text-[10px] font-semibold text-[#052012]">
          Run epoch
          <ExternalLink className="size-3" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
