"use client";

import Link from "next/link";
import { useState } from "react";
import { Badge, NetworkBadge, StatusBadge } from "@/components/ui/badge";
import { CtaButton } from "@/components/ui/cta";
import { EnsName, AccountLink } from "@/components/ui/ledger";
import { ensRecordsFor, STRATEGY_META, type AgentState } from "@/lib/fleet";
import { cn } from "@/lib/cn";

/**
 * ENSv2 fleet tree — spec §7.3 panel 2. Interactive subtree under
 * darwindesk.eth; selecting a node resolves its ENSIP-25/26/31 records and
 * offers the x402 hire action.
 */
export function FleetTree({
  agents,
  selectedId,
  onSelect,
  onHire,
}: {
  agents: AgentState[];
  selectedId: string;
  onSelect: (id: string) => void;
  onHire?: (id: string) => void;
}) {
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="grid size-8 place-items-center rounded-md border border-phosphor/40 bg-phosphor-dim font-mono text-[10px] font-semibold text-phosphor">
          ETH
        </span>
        <div className="min-w-0">
          <p className="truncate font-mono text-[13px] font-semibold">darwindesk.eth</p>
          <p className="font-mono text-[10px] text-ink-muted">parent · treasury controller</p>
        </div>
        <Badge tone="phosphor" className="ml-auto">
          root
        </Badge>
      </div>

      <ul className="flex flex-col border-t border-edge">
        {agents.map((agent) => {
          const pruned = agent.status === "PRUNED";
          const selected = agent.agentId === selectedId;
          return (
            <li key={`${agent.agentId}-${agent.generation}`}>
              <button
                type="button"
                onClick={() => onSelect(agent.agentId)}
                aria-current={selected ? "true" : undefined}
                className={cn(
                  "flex w-full items-center gap-3 border-b border-edge px-4 py-2.5 text-left transition-colors duration-100 hover:bg-elevated",
                  selected && "bg-elevated",
                )}
              >
                <span className="relative ml-3 h-px w-4 shrink-0 bg-edge-strong" aria-hidden />
                <span
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    pruned ? "bg-pruned" : agent.status === "PAUSED" ? "bg-amber" : "bg-phosphor pulse-dot text-phosphor",
                  )}
                  aria-hidden
                />
                <EnsName
                  name={agent.ensName}
                  strikethrough={pruned}
                  className={cn("truncate", selected && !pruned && "text-phosphor")}
                />
                <span className="ml-auto flex shrink-0 items-center gap-2">
                  <span className="font-mono text-[10px] text-ink-muted">gen {agent.generation}</span>
                  <StatusBadge status={agent.status} pulse />
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <SelectedAgent agent={agents.find((a) => a.agentId === selectedId)} onHire={onHire} />
    </div>
  );
}

function SelectedAgent({
  agent,
  onHire,
}: {
  agent?: AgentState;
  onHire?: (id: string) => void;
}) {
  const [hireState, setHireState] = useState<"idle" | "pricing" | "paid">("idle");
  const [hirePrice, setHirePrice] = useState<string>("");

  if (!agent) {
    return (
      <p className="px-4 py-6 text-[13px] text-ink-muted">Select a node to resolve records.</p>
    );
  }

  const records = ensRecordsFor(agent);
  const priceUsd = Number(agent.x402QuotePriceMicroUsd) / 1_000_000;
  const pruned = agent.status === "PRUNED";

  const hire = () => {
    if (pruned || hireState !== "idle") return;
    setHireState("pricing");
    setHirePrice(`$${priceUsd.toFixed(4)}`);
    onHire?.(agent.agentId);
    // Simulated 402 → settle flow; the real system returns HTTP 402 with
    // x402 payment requirements, then settles via Blocky402.
    setTimeout(() => setHireState("paid"), 1400);
  };

  return (
    <div className="border-t border-edge bg-elevated/60 px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          {STRATEGY_META[agent.strategyType].short} · {STRATEGY_META[agent.strategyType].label}
        </p>
        <NetworkBadge network="HEDERA_TESTNET" />
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">
        {STRATEGY_META[agent.strategyType].blurb}
      </p>

      <dl className="mt-3.5 space-y-1.5 font-mono text-[11px]">
        <div className="flex justify-between gap-3">
          <dt className="text-ink-muted">agent-registration</dt>
          <dd className="truncate text-ink" title={records.agentRegistration}>
            {`ENSIP-25 = "1"`}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="shrink-0 text-ink-muted">endpoint[mcp]</dt>
          <dd className="truncate text-evm" title={records.endpointMcp}>
            mcp.darwindesk.example/{agent.agentId}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="shrink-0 text-ink-muted">x402 price</dt>
          <dd className="text-phosphor">${priceUsd.toFixed(4)} / call</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="shrink-0 text-ink-muted">account</dt>
          <dd>
            <AccountLink network="HEDERA_TESTNET" accountId={agent.hederaAccountId} />
          </dd>
        </div>
      </dl>

      <div className="mt-4">
        {pruned ? (
          <p className="rounded-md border border-pruned/30 bg-pruned/10 px-3 py-2 font-mono text-[11px] text-pruned">
            Subname revoked — endpoint cleared, agent uncontactable
          </p>
        ) : hireState === "paid" ? (
          <p className="flex items-center justify-between rounded-md border border-phosphor/30 bg-phosphor-dim/50 px-3 py-2 font-mono text-[11px] text-phosphor">
            Quote settled {hirePrice} · revenue → HCS
            <Link href="/floor" className="underline underline-offset-4">
              view row
            </Link>
          </p>
        ) : (
          <CtaButton size="sm" onClick={hire} aria-busy={hireState === "pricing"} disabled={hireState === "pricing"}>
            {hireState === "pricing" ? "Requesting…" : `Hire via x402 ($${priceUsd.toFixed(2)})`}
          </CtaButton>
        )}
      </div>
    </div>
  );
}
