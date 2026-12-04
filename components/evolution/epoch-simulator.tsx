"use client";

import { useState } from "react";
import { CtaButton } from "@/components/ui/cta";
import { StatusBadge } from "@/components/ui/badge";
import { EnsName } from "@/components/ui/ledger";
import { cn } from "@/lib/cn";
import { formatPercent, formatUsdcSigned } from "@/lib/format";
import { SURVIVAL_FLOOR } from "@/lib/fleet";

/**
 * Interactive epoch simulation — deterministic, client-side demo of the
 * spec's prune/spawn verdict. Runs through phases with timed beats so the
 * survival logic is legible, not just stated.
 */

const ROSTER = [
  { id: "guard-01", gen: 1, netPnl: 2_910_000n, gross: 4_750_000n, price: 20_000n },
  { id: "maker-02", gen: 1, netPnl: 1_470_000n, gross: 2_300_000n, price: 25_000n },
  { id: "scout-03", gen: 1, netPnl: -470_000n, gross: 90_000n, price: 5_000n },
  { id: "guard-04", gen: 2, netPnl: 1_120_000n, gross: 1_780_000n, price: 19_000n },
] as const;

type Phase = "idle" | "computing" | "pruning" | "spawning" | "done";

const PHASE_COPY: Record<Exclude<Phase, "idle">, string> = {
  computing: "Reading HCS topic · recomputing margins in bigint micro-USDC",
  pruning: "scout-03 below survival floor — sweep → revoke hook → delete subname",
  spawning: "guard-01 is fittest survivor — minting mutated child guard-05",
  done: "Epoch 13 sealed · 3 events committed to HCS · state hash updated",
};

export function EpochSimulator() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [line, setLine] = useState(0); // how many verdict lines revealed

  const run = async () => {
    setPhase("computing");
    setLine(0);
    await wait(700);
    setPhase("pruning");
    await wait(1100);
    setPhase("spawning");
    await wait(1100);
    setPhase("done");
  };

  const spawnedPrice = (ROSTER[0].price * 95n) / 100n;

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
          {ROSTER.map((agent) => {
            const pruned = (phase === "pruning" || phase === "spawning" || phase === "done") && agent.id === "scout-03";
            const spawning = (phase === "spawning" || phase === "done") && agent.id === "guard-01";
            const alive = agent.netPnl >= SURVIVAL_FLOOR;
            return (
              <li
                key={agent.id}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 transition-all duration-300",
                  pruned
                    ? "border-pruned/40 bg-pruned/10"
                    : alive
                      ? "border-edge bg-elevated/60"
                      : "border-amber/40 bg-amber/10",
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
                    {formatPercent((agent.netPnl * 10_000n) / agent.gross, { signed: false })}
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
                <span className="font-mono text-[10px] text-ink-muted">gen 3</span>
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
              const visible = phaseIndex(phase) > i || (phaseIndex(phase) === i && line >= 1);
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
                    {visible ? entry.text : "· · ·"}
                  </span>
                </li>
              );
            })}
          </ol>
          {(phase === "pruning" || phase === "spawning" || phase === "done") && (
            <p className="mt-3 border-t border-edge pt-2.5 text-ink-muted">
              {PHASE_COPY[phase]}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

const PHASE_LOG = [
  { phase: "computing", text: "hcs.fetch(topic) → 127 events → computeFleetSnapshot()", tone: "text-evm" },
  { phase: "pruning", text: "scout-03 netPnl −$0.47 < floor −$0.50 → EVOLUTION_PRUNE", tone: "text-pruned" },
  { phase: "spawning", text: "guard-01 netPnl +$2.91 → EVOLUTION_SPAWN guard-05 (gen 3)", tone: "text-phosphor" },
  { phase: "done", text: "sha256(canonicalJson) = 9f3a…c41d ✓ replay-verified", tone: "text-ink" },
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
