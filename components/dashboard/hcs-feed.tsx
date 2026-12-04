"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { EnsName, PnlValue } from "@/components/ui/ledger";
import { formatUtc } from "@/lib/format";
import type { HcsLedgerEvent } from "@/lib/fleet";

const KIND_TONE: Record<string, string> = {
  REVENUE_X402: "border-phosphor/40 text-phosphor",
  REVENUE_DEFI: "border-phosphor/40 text-phosphor",
  COST_INFERENCE: "border-amber/40 text-amber",
  COST_GAS: "border-amber/40 text-amber",
  DECISION: "border-evm/40 text-evm",
  EVOLUTION_PRUNE: "border-pruned/40 text-pruned",
  EVOLUTION_SPAWN: "border-phosphor/60 text-phosphor",
};

const KIND_LABEL: Record<string, string> = {
  REVENUE_X402: "REVENUE_X402",
  REVENUE_DEFI: "REVENUE_DEFI",
  COST_INFERENCE: "COST_INFERENCE",
  COST_GAS: "COST_GAS",
  DECISION: "DECISION",
  EVOLUTION_PRUNE: "EVOLUTION_PRUNE",
  EVOLUTION_SPAWN: "EVOLUTION_SPAWN",
};

/** HCS audit feed — spec §7.3 panel 3b. Latest events stream, newest first. */
export function HcsFeed({
  events,
  topicId,
  className,
}: {
  events: HcsLedgerEvent[];
  topicId: string;
  className?: string;
}) {
  const scroller = useRef<HTMLUListElement>(null);
  const topEventId = events[0] ? `${events[0].seq}-${events[0].ts}` : "";

  // Gentle scroll reset only when the newest event changes — not on every render.
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [topEventId]);

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex items-center justify-between border-b border-edge px-3.5 py-2">
        <a
          href={`https://hashscan.io/testnet/topic/${topicId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted transition-colors duration-100 hover:text-phosphor"
        >
          topic {topicId} ↗
        </a>
        <span className="font-mono text-[10px] text-ink-muted">≤900 B · signed</span>
      </div>

      <ul
        ref={scroller}
        role="log"
        aria-live="polite"
        aria-label="Hedera consensus audit feed"
        className="min-h-0 flex-1 divide-y divide-edge overflow-y-auto"
      >
        {events.slice(0, 24).map((e, i) => (
          <li
            key={`${e.seq}-${e.ts}-${e.txRef}`}
            className={cn("px-3.5 py-2.5", i === 0 && "row-in")}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "rounded border px-1.5 py-0.5 font-mono text-[9px] tracking-[0.08em]",
                  KIND_TONE[e.kind],
                )}
              >
                {KIND_LABEL[e.kind]}
              </span>
              <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                {formatUtc(e.ts).split(" · ")[1]}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-3">
              <EnsName name={`${e.agentId}.darwindesk.eth`} className="text-[12px]" />
              <PnlValue
                micros={e.kind === "DECISION" || e.kind.startsWith("EVOLUTION") ? 0n : BigInt(e.amountMicroUsd)}
                context="compact"
                className={cn("text-[12px]", (e.kind === "DECISION" || e.kind.startsWith("EVOLUTION")) && "text-ink-muted")}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
