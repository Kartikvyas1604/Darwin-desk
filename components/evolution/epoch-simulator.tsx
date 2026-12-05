"use client";

import { useState } from "react";
import { CtaButton } from "@/components/ui/cta";
import { StatusBadge } from "@/components/ui/badge";
import { EnsName } from "@/components/ui/ledger";
import { cn } from "@/lib/cn";
import { formatPercent, formatUsdcSigned } from "@/lib/format";
import {
  computeFleetSnapshot,
  generateLedger,
  shouldPrune,
  SURVIVAL_FLOOR,
} from "@/lib/fleet";

/**
 * Interactive epoch simulation — deterministic, client-side demo of the
 * spec's prune/spawn verdict. Reads the same fixed event stream as the rest
 * of the app, so the verdict is identical every run and matches the floor.
 */

type SimAgent = {
  id: string;
  gen: number;
  netPnl: bigint;
  marginBps: bigint;
  price: bigint;
  belowFloor: boolean;
};

function buildRoster(): SimAgent[] {
  return computeFleetSnapshot(generateLedger())
    .agents.filter((s) => s.agent.status === "ACTIVE")
    .map((s) => ({
      id: s.agent.agentId,
      gen: s.agent.generation,
      netPnl: s.netPnlMicroUsd,
      marginBps: s.marginBps,
      price: s.agent.x402QuotePriceMicroUsd,
      belowFloor: s.netPnlMicroUsd < s.agent.survivalFloorMicroUsd,
    }));
}

type Phase = "idle" | "computing" | "pruning" | "spawning" | "done";

export function EpochSimulator() {
  const [roster] = useState<SimAgent[]>(buildRoster);
  const [phase, setPhase] = useState<Phase>("idle");

  const failing = roster.filter((a) => a.belowFloor);
  const best = [...roster].sort((a, b) => (a.netPnl > b.netPnl ? -1 : 1))[0];
  const spawnedPrice = (best.price * 95n) / 100n;

  const run = async () => {
    setPhase("computing");
    await wait(700);
    setPhase("pruning");
    await wait(1100);
    setPhase("spawning");
    await wait(1100);
    setPhase("done");
  };

  return (
    <div className="rounded-lg border border-edge bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge px-4 py-2.5">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          Epoch simulator · deterministic
        </span>
        <CtaButton size="sm" onClick={run} disabled={phase !== "idle" && phase !== "done"} aria-busy={phase !== "idle" && phase !== "done"}>
          {phase === "idle" ? "Run epoch 13" : phase === "done" ? "Run again" : "Running…"}
        </CtaButton>
      </div>

      <div className="grid gap-4 p-4 md:grid-cols-[1.2fr_1fr]">
        {/* fleet state */}
        <ul className="flex flex-col gap-2" aria-live="polite">
          {roster.map((agent) => {
            const pruned = (phase === "pruning" || phase === "spawning" || phase === "done") && agent.belowFloor;
            const spawning = (phase === "spawning" || phase === "done") && agent.id === best.id;
            return (
              <li
                key={agent.id}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 transition-[border-color,background-color] duration-300",
                  pruned
                    ? "border-pruned/40 bg-pruned/10"
                    : agent.belowFloor
                      ? "border-amber/40 bg-amber/10"
                      : "border-edge bg-elevated/60",
                  spawning && "border-phosphor/50",
                )}
              >
                <span className="flex items-center gap-2.5">
                  <StatusBadge
                    status={pruned ? "PRUNED" : "ACTIVE"}
                    pulse
                    className={cn(pruned && "bg-pruned/10")}
                  />
                  <EnsName
                    name={`${agent.id}.darwindesk.eth`}
                    strikethrough={pruned}
                    className={cn("text-[13px]", spawning && "text-phosphor")}
                  />
                </span>
                <span className="flex items-center gap-4 font-mono text-[11px]">
                  <span className={cn("tabular-nums", agent.netPnl >= 0n ? "text-phosphor" : "text-pruned")}>
                    {formatUsdcSigned(agent.netPnl, "detailed")}
                  </span>
                  <span className="hidden w-24 text-right text-ink-muted tabular-nums sm:inline">
                    {formatPercent(agent.marginBps, { signed: false })}
                  </span>
                </span>
              </li>
            );
          })}

          {(phase === "spawning" || phase === "done") && (
            <li className="flex items-center justify-between gap-3 rounded-md border border-phosphor/50 bg-phosphor-dim/40 px-3.5 py-2.5">
              <span className="flex items-center gap-2.5">
                <StatusBadge status="ACTIVE" pulse />
                <EnsName name="guard-05.darwindesk.eth" className="text-[13px] text-phosphor" />
                <span className="font-mono text-[10px] text-ink-muted">gen {best.gen + 1}</span>
              </span>
              <span className="font-mono text-[11px] text-ink-muted">
                price <span className="text-phosphor tabular-nums">${(Number(spawnedPrice) / 1_000_000).toFixed(4)}</span> · −5%
              </span>
            </li>
          )}
        </ul>

        {/* verdict console */}
        <div className="rounded-md border border-edge bg-base p-3.5 font-mono text-[11px] leading-relaxed">
          <p className="text-[10px] uppercase tracking-[0.14em] text-ink-muted">Verdict log</p>
          <ol className="mt-2.5 space-y-2" aria-live="polite">
            {phase === "idle" && (
              <li className="text-ink-muted">
                Press run. The engine reads the HCS ledger and lets the numbers decide —
                no admin override, no second chances.
              </li>
            )}
            {phase !== "idle" && PHASE_LOG.map((entry, i) => {
              const visible = phaseIndex(phase) >= i;
              const active = phaseIndex(phase) === i;
              return (
                <li
                  key={entry.phase}
                  className={cn(
                    "transition-opacity duration-300",
                    visible ? "opacity-100" : "opacity-25",
                  )}
                >
                  <span className={cn(active ? "text-phosphor" : entry.tone)}>
                    {visible ? entry.text() : "· · ·"}
                  </span>
                </li>
              );
            })}
          </ol>
          {(phase === "pruning" || phase === "spawning" || phase === "done") && (
            <p className="mt-3 border-t border-edge pt-2.5 text-ink-muted">
              {phase === "pruning" &&
                `${failing.length} agent(s) below the ${formatUsdcSigned(SURVIVAL_FLOOR)} survival floor — sweep → revoke hook → delete subname`}
              {phase === "spawning" &&
                `${best.id} is fittest survivor — minting mutated child, quote price −5%, cap inherited`}
              {phase === "done" &&
                "Epoch 13 sealed · verdict events committed to HCS · state hash updated"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

const PHASE_LOG = [
  { phase: "computing", text: () => "hcs.fetch(topic) → events → computeFleetSnapshot()", tone: "text-evm" },
  {
    phase: "pruning",
    text: () => {
      const s = computeFleetSnapshot(generateLedger()).agents.find((a) => shouldPrune(a) && a.agent.status === "ACTIVE");
      if (!s) return "no agent fails the verdict → fleet survives";
      const zeroRevenue =
        s.grossRevenueMicroUsd === 0n && s.totalCostMicroUsd > 0n;
      return zeroRevenue
        ? `${s.agent.agentId} netPnl ${formatUsdcSigned(s.netPnlMicroUsd)} · zero revenue × 3 cycles → EVOLUTION_PRUNE`
        : `${s.agent.agentId} netPnl ${formatUsdcSigned(s.netPnlMicroUsd)} < floor ${formatUsdcSigned(s.agent.survivalFloorMicroUsd)} → EVOLUTION_PRUNE`;
    },
    tone: "text-pruned",
  },
  {
    phase: "spawning",
    text: () => {
      const best = computeFleetSnapshot(generateLedger())
        .agents.filter((a) => a.agent.status === "ACTIVE")
        .sort((a, b) => (a.netPnlMicroUsd > b.netPnlMicroUsd ? -1 : 1))[0];
      return `${best?.agent.agentId} netPnl ${formatUsdcSigned(best?.netPnlMicroUsd)} → EVOLUTION_SPAWN guard-05 (gen ${(best?.agent.generation ?? 0) + 1})`;
    },
    tone: "text-phosphor",
  },
  { phase: "done", text: () => "sha256(canonicalJson) → state hash ✓ replay-verified", tone: "text-ink" },
] as const;

function phaseIndex(phase: Phase): number {
  switch (phase) {
    case "computing":
      return 0;
    case "pruning":
      return 1;
    case "spawning":
      return 2;
    case "done":
      return 3;
    default:
      return 0;
  }
}

function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
