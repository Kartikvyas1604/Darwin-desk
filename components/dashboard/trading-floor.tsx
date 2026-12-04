"use client";

import { useRef, useState } from "react";
import { Panel } from "@/components/ui/panel";
import { StatusBadge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { KpiBar } from "@/components/dashboard/kpi-bar";
import { FleetTree } from "@/components/dashboard/fleet-tree";
import { PnlLedger } from "@/components/dashboard/pnl-ledger";
import { HcsFeed } from "@/components/dashboard/hcs-feed";
import { GuardrailDemo } from "@/components/dashboard/guardrail-demo";
import { EvolutionControls } from "@/components/dashboard/evolution-controls";
import { useFleet } from "@/hooks/use-fleet";

const HCS_TOPIC = "0.0.6548891";

const TABS = [
  { id: "ledger", label: "P&L ledger" },
  { id: "hcs", label: "Audit feed" },
  { id: "guardrail", label: "Guardrail" },
] as const;

type TabId = (typeof TABS)[number]["id"];

/**
 * Evolutionary Trading Floor — calm layout: 4 KPIs, the fleet tree, one
 * tabbed activity panel, and a slim epoch strip. Progressive disclosure:
 * everything dense is one click away, nothing fights for attention.
 */
export function TradingFloor() {
  const fleet = useFleet();
  const [selectedId, setSelectedId] = useState("guard-01");
  const [tab, setTab] = useState<TabId>("ledger");
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  const activeCount = fleet.agents.filter((a) => a.status === "ACTIVE").length;
  const prunedCount = fleet.agents.filter((a) => a.status === "PRUNED").length;
  const decisionCount = fleet.snapshot.agents.reduce((n, s) => n + s.decisionCount, 0);
  const snapshots = new Map(fleet.snapshot.agents.map((s) => [s.agent.agentId, s]));

  // Roving focus: ArrowLeft/ArrowRight moves between tabs.
  const onTabKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const idx = TABS.findIndex((t) => t.id === tab);
    const next = e.key === "ArrowRight" ? (idx + 1) % TABS.length : (idx - 1 + TABS.length) % TABS.length;
    const nextTab = TABS[next]!;
    setTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6 lg:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight md:text-[28px]">
            Evolutionary Trading Floor
          </h1>
          <p className="mt-1.5 max-w-xl text-[13px] text-ink-muted">
            Who is earning, who is burning, and what the hook decided — every number links
            to its explorer transaction.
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

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(300px,340px)_1fr]">
        {/* Fleet identity */}
        <Panel kicker="ENSv2" title="Fleet" bodyClassName="flex flex-col">
          <FleetTree
            agents={fleet.agents}
            snapshots={snapshots}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onHire={fleet.settleX402Hire}
          />
        </Panel>

        {/* One tabbed activity panel */}
        <Panel
          kicker="Activity"
          title={
            <span className="sr-only">Fleet activity</span>
          }
          bodyClassName="flex flex-col min-h-[560px]"
          actions={
            <div
              role="tablist"
              aria-label="Activity views"
              onKeyDown={onTabKeyDown}
              className="flex items-center gap-1"
            >
              {TABS.map((t) => (
                <button
                  key={t.id}
                  ref={(el) => {
                    tabRefs.current[t.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  aria-controls={`floor-tab-${t.id}`}
                  tabIndex={tab === t.id ? 0 : -1}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "rounded-md px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors duration-100",
                    tab === t.id
                      ? "bg-elevated text-phosphor"
                      : "text-ink-muted hover:bg-elevated hover:text-ink",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          }
        >
          <div
            id="floor-tab-ledger"
            role="tabpanel"
            aria-label="P&L ledger"
            hidden={tab !== "ledger"}
            className={cn("min-h-0 flex-1 flex-col", tab === "ledger" ? "flex" : "hidden")}
          >
            <PnlLedger events={fleet.events} className="h-full" />
          </div>
          <div
            id="floor-tab-hcs"
            role="tabpanel"
            aria-label="HCS audit feed"
            hidden={tab !== "hcs"}
            className={cn("min-h-0 flex-1 flex-col", tab === "hcs" ? "flex" : "hidden")}
          >
            <HcsFeed events={fleet.events} topicId={HCS_TOPIC} className="h-full" />
          </div>
          <div
            id="floor-tab-guardrail"
            role="tabpanel"
            aria-label="Guardrail demo"
            hidden={tab !== "guardrail"}
            className={cn("min-h-0 flex-1", tab === "guardrail" ? "flex flex-col" : "hidden")}
          >
            <GuardrailDemo agents={fleet.agents} onRun={fleet.runGuardrailSwap} />
          </div>
        </Panel>
      </div>

      {/* Epoch strip */}
      <Panel kicker="Evolution engine" className="mt-5">
        <EvolutionControls onRunEpoch={fleet.runEpoch} />
      </Panel>
    </div>
  );
}
