"use client";

import { useState } from "react";
import { CtaButton } from "@/components/ui/cta";
import { StatusBadge } from "@/components/ui/badge";
import { EnsName } from "@/components/ui/ledger";
import { cn } from "@/lib/cn";
import { formatPercent, formatUsdcSigned } from "@/lib/format";

/**
 * Interactive epoch simulation — presentational client component. The verdict
 * lines are computed by the server from the same event stream the floor uses;
 * this component animates the phases so the survival logic is legible.
 */

export interface SimAgent {
  id: string;
  gen: number;
  netPnl: string;
  marginBps: string;
  price: string;
  failing: boolean;
}

export interface SimVerdict {
  bestId: string;
  spawnName: string;
  spawnGen: number;
  spawnPrice: string;
  pruneLine: string;
  spawnLine: string;
}

type Phase = "idle" | "computing" | "pruning" | "spawning" | "done";

export function EpochSimulator({
  roster,
  verdict,
  nextEpoch,
  survivalFloor,
}: {
  roster: SimAgent[];
  verdict: SimVerdict;
  nextEpoch: number;
  survivalFloor: string;
}) {
  const [phase, setPhase] = useState<Phase>("idle");

  const run = async () => {
    setPhase("computing");
    await wait(700);
    setPhase("pruning");
    await wait(1100);
    setPhase("spawning");
    await wait(1100);
    setPhase("done");
  };

  const failing = roster.filter((a) => a.failing);

  return (
    <div className="rounded-lg border border-edge bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge px-4 py-2.5">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
          Epoch simulator · deterministic
        </span>
        <CtaButton size="sm" onClick={run} disabled={phase !== "idle" && phase !== "done"} aria-busy={phase !== "idle" && phase !== "done"}>
          {phase === "idle" ? `Run epoch ${nextEpoch}` : phase === "done" ? "Run again" : "Running…"}
        </CtaButton>
      </div>

      <div className="grid gap-4 p-4 md:grid-cols-[1.2fr_1fr]">
        {/* fleet state */}
        <ul className="flex flex-col gap-2" aria-live="polite">
          {roster.map((agent) => {
            const pruned = (phase === "pruning" || phase === "spawning" || phase === "done") && agent.failing;
            const spawning = (phase === "spawning" || phase === "done") && agent.id === verdict.bestId;
            return (
              <li
                key={agent.id}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 transition-[border-color,background-color] duration-300",
                  pruned
                    ? "border-pruned/40 bg-pruned/10"
                    : agent.failing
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
                  <span className={cn("tabular-nums", BigInt(agent.netPnl) >= 0n ? "text-phosphor" : "text-pruned")}>
                    {formatUsdcSigned(BigInt(agent.netPnl), "detailed")}
                  </span>
                  <span className="hidden w-24 text-right text-ink-muted tabular-nums sm:inline">
                    {formatPercent(BigInt(agent.marginBps), { signed: false })}
                  </span>
                </span>
              </li>
            );
          })}

          {(phase === "spawning" || phase === "done") && (
            <li className="flex items-center justify-between gap-3 rounded-md border border-phosphor/50 bg-phosphor-dim/40 px-3.5 py-2.5">
              <span className="flex items-center gap-2.5">
                <StatusBadge status="ACTIVE" pulse />
                <EnsName name={`${verdict.spawnName}.darwindesk.eth`} className="text-[13px] text-phosphor" />
                <span className="font-mono text-[10px] text-ink-muted">gen {verdict.spawnGen}</span>
              </span>
              <span className="font-mono text-[11px] text-ink-muted">
                price{" "}
                <span className="text-phosphor tabular-nums">
                  ${(Number(BigInt(verdict.spawnPrice)) / 1_000_000).toFixed(4)}
                </span>{" "}
                · −5%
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
                Press run. The engine reads the ledger and lets the numbers decide — no
                override, no second chances.
              </li>
            )}
            {phase !== "idle" &&
              VERDICT_LOG.map((entry, i) => {
                const visible = phaseIndex(phase) >= i;
                const active = phaseIndex(phase) === i;
                return (
                  <li
                    key={entry.phase}
                    className={cn("transition-opacity duration-300", visible ? "opacity-100" : "opacity-25")}
                  >
                    <span className={cn(active ? "text-phosphor" : entry.tone)}>
                      {visible ? entry.text(verdict, nextEpoch) : "· · ·"}
                    </span>
                  </li>
                );
              })}
          </ol>
          {(phase === "pruning" || phase === "spawning" || phase === "done") && (
            <p className="mt-3 border-t border-edge pt-2.5 text-ink-muted">
              {phase === "pruning" &&
                `${failing.length} agent(s) below the ${formatUsdcSigned(BigInt(survivalFloor))} survival floor — sweep → revoke hook → delete subname`}
              {phase === "spawning" &&
                `${verdict.bestId} is fittest survivor — minting mutated child, quote price −5%, cap inherited`}
              {phase === "done" &&
                `Epoch ${nextEpoch} sealed · verdict events committed to HCS · state hash updated`}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

const VERDICT_LOG = [
  {
    phase: "computing",
    text: () => "ledger.fetch(topic) → events → computeFleetSnapshot()",
    tone: "text-evm",
  },
  {
    phase: "pruning",
    text: (v: SimVerdict) => v.pruneLine,
    tone: "text-pruned",
  },
  {
    phase: "spawning",
    text: (v: SimVerdict) => v.spawnLine,
    tone: "text-phosphor",
  },
  {
    phase: "done",
    text: (_v: SimVerdict, nextEpoch: number) =>
      `epoch ${nextEpoch} verdict committed to HCS ✓ replay-verified`,
    tone: "text-ink",
  },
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
