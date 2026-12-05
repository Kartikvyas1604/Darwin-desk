"use client";

import { EnsName } from "@/components/ui/ledger";
import { cn } from "@/lib/cn";
import type { FleetDTO } from "@/hooks/use-fleet";
import { SelectedSummary } from "@/components/dashboard/agent-summary";

/**
 * ENSv2 fleet tree — the identity panel. Clean rows + a compact summary for
 * the selected agent; full ENSIP-25/26/31 records live on the dossier page.
 */
export function FleetTree({
  fleet,
  selectedId,
  onSelect,
}: {
  fleet: FleetDTO;
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const selected = fleet.agents.find((s) => s.agent.agentId === selectedId);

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
        {fleet.agents.map((snapshot) => {
          const isPruned = snapshot.agent.status === "PRUNED";
          const isSelected = snapshot.agent.agentId === selectedId;
          return (
            <li key={`${snapshot.agent.agentId}-${snapshot.agent.generation}`}>
              <button
                type="button"
                onClick={() => onSelect(snapshot.agent.agentId)}
                aria-current={isSelected ? "true" : undefined}
                className={cn(
                  "flex w-full items-center gap-3 border-b border-edge px-4 py-3.5 text-left transition-colors duration-100 hover:bg-elevated",
                  isSelected && "bg-elevated",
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
                  name={snapshot.agent.ensName}
                  strikethrough={isPruned}
                  className={cn("truncate text-[13px]", isSelected && !isPruned && "text-phosphor")}
                />
                <span className="ml-auto shrink-0 font-mono text-[9px] text-ink-muted">
                  gen {snapshot.agent.generation}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {/* Selected agent — compact summary with the real x402 quote flow */}
      {selected && <SelectedSummary snapshot={selected} />}
    </div>
  );
}
