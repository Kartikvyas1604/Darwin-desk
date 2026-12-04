"use client";

import { useState } from "react";
import { Panel } from "@/components/ui/panel";
import { StatusBadge } from "@/components/ui/badge";
import { KpiBar } from "@/components/dashboard/kpi-bar";
import { FleetTree } from "@/components/dashboard/fleet-tree";
import { PnlLedger } from "@/components/dashboard/pnl-ledger";
import { HcsFeed } from "@/components/dashboard/hcs-feed";
import { GuardrailDemo } from "@/components/dashboard/guardrail-demo";
import { EvolutionControls } from "@/components/dashboard/evolution-controls";
import { useFleet } from "@/hooks/use-fleet";

const HCS_TOPIC = "0.0.6548891";

/**
 * Evolutionary Trading Floor — the 4-panel dashboard (spec §7.3).
 * Dense layout: KPI bar → fleet tree + ledger + HCS feed → guardrail + evolution.
 */
export function TradingFloor() {
  const fleet = useFleet();
  const [selectedId, setSelectedId] = useState("guard-01");

  const activeCount = fleet.agents.filter((a) => a.status === "ACTIVE").length;
  const prunedCount = fleet.agents.filter((a) => a.status === "PRUNED").length;
  const decisionCount = fleet.snapshot.agents.reduce((n, s) => n + s.decisionCount, 0);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight md:text-[28px]">
            Evolutionary Trading Floor
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            Live P&L ledger, ENSv2 subtree and guardrail verdicts. Every row links to its explorer transaction.
          </p>
        </div>
        <StatusBadge status="ACTIVE" pulse className="text-[11px]" />
      </header>

      <KpiBar
        snapshot={fleet.snapshot}
        epoch={fleet.epoch}
        activeCount={activeCount}
        prunedCount={prunedCount}
        decisionCount={decisionCount}
      />

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(300px,340px)_1fr]">
        {/* Left rail */}
        <div className="flex flex-col gap-4">
          <Panel
            kicker="ENSv2 subtree"
            title="*.darwindesk.eth"
            actions={<span className="font-mono text-[10px] text-ink-muted">sepolia</span>}
          >
            <FleetTree
              agents={fleet.agents}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onHire={fleet.settleX402Hire}
            />
          </Panel>

          <Panel kicker="Uniswap v4" title="AgentGuardHook · verdicts">
            <GuardrailDemo agents={fleet.agents} onRun={fleet.runGuardrailSwap} />
          </Panel>
        </div>

        {/* Right: ledger + feed */}
        <div className="grid min-w-0 gap-4 xl:grid-cols-[1.6fr_1fr]">
          <Panel
            kicker="HCS ledger"
            title="P&L stream"
            bodyClassName="flex flex-col h-[520px]"
            actions={
              <span className="font-mono text-[10px] text-ink-muted">
                {fleet.events.length} events
              </span>
            }
          >
            <PnlLedger events={fleet.events} now={fleet.now} className="h-full" />
          </Panel>

          <Panel
            kicker="Hedera Consensus"
            title="Audit feed"
            bodyClassName="flex flex-col h-[520px]"
          >
            <HcsFeed events={fleet.events} topicId={HCS_TOPIC} className="h-full" />
          </Panel>
        </div>
      </div>

      <Panel kicker="Evolution engine" title="Epoch trigger · admin-gated" className="mt-4">
        <EvolutionControls onRunEpoch={fleet.runEpoch} />
      </Panel>
    </div>
  );
}
