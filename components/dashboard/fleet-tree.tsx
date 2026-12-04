"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { CtaButton, CtaLink } from "@/components/ui/cta";
import { EnsName, PnlValue } from "@/components/ui/ledger";
import { STRATEGY_META, type AgentState, type AgentSnapshot } from "@/lib/fleet";
import { cn } from "@/lib/cn";
import { formatUsdcAbsolute } from "@/lib/format";

/**
 * ENSv2 fleet tree — the identity panel. Clean rows + a compact summary for
 * the selected agent; full ENSIP-25/26/31 records live on the dossier page.
 */
export function FleetTree({
  agents,
  snapshots,
  selectedId,
  onSelect,
  onHire,
}: {
  agents: AgentState[];
  snapshots: Map<string, AgentSnapshot>;
  selectedId: string;
  onSelect: (id: string) => void;
  onHire?: (id: string) => void;
}) {
  const selected = agents.find((a) => a.agentId === selectedId);

  return (
    <div className="flex flex-col">
      {/* Root */}
      <div className="flex items-center gap-3 px-4 py-3.5">
        <span className="grid size-8 place-items-center rounded-md border border-phosphor/40 bg-phosphor-dim font-mono text-[10px] font-semibold text-phosphor">
          ETH
        </span>
        <p className="font-mono text-[13px] font-semibold">darwindesk.eth</p>
        <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.14em] text-ink-muted">
          treasury
        </span>
      </div>

      {/* Children */}
      <ul className="border-t border-edge">
        {agents.map((agent) => {
          const isPruned = agent.status === "PRUNED";
          const isSelected = agent.agentId === selectedId;
          return (
            <li key={`${agent.agentId}-${agent.generation}`}>
              <button
                type="button"
                onClick={() => onSelect(agent.agentId)}
                aria-current={isSelected ? "true" : undefined}
                className={cn(
                  "flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors duration-100 hover:bg-elevated",
                  isSelected && "bg-elevated",
                  agent.agentId !== selectedId && "border-b border-edge",
                  isSelected && "border-b border-edge",
                )}
              >
                <span
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    isPruned ? "bg-pruned" : "bg-phosphor pulse-dot text-phosphor",
                  )}
                  aria-hidden
                />
                <EnsName
                  name={agent.ensName}
                  strikethrough={isPruned}
                  className={cn("truncate text-[13px]", isSelected && !isPruned && "text-phosphor")}
                />
                <span className="ml-auto shrink-0 font-mono text-[9px] text-ink-muted">
                  gen {agent.generation}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* Selected agent — compact summary */}
      {selected && (
        <SelectedSummary
          agent={selected}
          snapshot={snapshots.get(selected.agentId)}
          onHire={onHire}
        />
      )}
    </div>
  );
}

function SelectedSummary({
  agent,
  snapshot,
  onHire,
}: {
  agent: AgentState;
  snapshot?: AgentSnapshot;
  onHire?: (id: string) => void;
}) {
  const [hireState, setHireState] = useState<"idle" | "pricing" | "paid">("idle");
  const pruned = agent.status === "PRUNED";
  const priceUsd = Number(agent.x402QuotePriceMicroUsd) / 1_000_000;

  const hire = () => {
    if (pruned || hireState !== "idle") return;
    setHireState("pricing");
    onHire?.(agent.agentId);
    setTimeout(() => setHireState("paid"), 1400);
  };

  return (
    <div className="border-t border-edge bg-elevated/50 px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <StatusBadge status={agent.status} pulse />
        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-muted">
          {STRATEGY_META[agent.strategyType].label}
        </span>
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-3">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-muted">net P&L</p>
          <PnlValue micros={snapshot?.netPnlMicroUsd} className="mt-1 block text-[15px] font-semibold" />
        </div>
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-muted">x402 price</p>
          <p className="mt-1 font-mono text-[15px] font-semibold text-ink tabular-nums">
            ${priceUsd.toFixed(4)}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {pruned ? (
          <p className="w-full rounded-md border border-pruned/30 bg-pruned/10 px-3 py-2 font-mono text-[10px] text-pruned">
            Revoked — uncontactable, permanently
          </p>
        ) : hireState === "paid" ? (
          <p className="w-full rounded-md border border-phosphor/30 bg-phosphor-dim/50 px-3 py-2 font-mono text-[10px] text-phosphor">
            Quote settled → revenue in HCS
          </p>
        ) : (
          <CtaButton size="sm" onClick={hire} aria-busy={hireState === "pricing"} disabled={hireState === "pricing"}>
            {hireState === "pricing" ? "Requesting…" : `Hire via x402`}
          </CtaButton>
        )}
        <CtaLink href={`/agents/${agent.agentId}`} variant="outline" size="sm" className="ml-auto">
          Dossier
          <ArrowUpRight className="size-3.5" aria-hidden />
        </CtaLink>
      </div>
      <p className="mt-2.5 text-[10px] text-ink-muted">
        ENSIP-25/26/31 records resolve on the dossier.
      </p>
      <p className="mt-1 font-mono text-[9px] text-ink-muted">
        {agent.hederaAccountId} · cap {formatUsdcAbsolute(agent.maxSwapMicroUsd, "compact")}
      </p>
    </div>
  );
}
