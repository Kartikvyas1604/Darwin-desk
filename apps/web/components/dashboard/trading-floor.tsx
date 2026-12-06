"use client";

import { useRef, useState } from "react";
import { Panel } from "@/components/ui/panel";
import { StatusBadge } from "@/components/ui/badge";
import { CtaButton } from "@/components/ui/cta";
import { cn } from "@/lib/cn";
import { KpiBar } from "@/components/dashboard/kpi-bar";
import { FleetTree } from "@/components/dashboard/fleet-tree";
import { PnlLedger } from "@/components/dashboard/pnl-ledger";
import { HcsFeed } from "@/components/dashboard/hcs-feed";
import { OnchainGuardrail } from "@/components/dashboard/onchain-guardrail";
import { EvolutionControls } from "@/components/dashboard/evolution-controls";
import { useFleet, type WebFleetDTO } from "@/hooks/use-fleet";

const TABS = [
  { id: "ledger", label: "P&L ledger" },
  { id: "hcs", label: "Audit feed" },
  { id: "guardrail", label: "Guardrail" },
] as const;

type TabId = (typeof TABS)[number]["id"];

/**
 * Evolutionary Trading Floor — calm layout: 4 KPIs, the fleet tree, one
 * tabbed activity panel (real ledger, real HCS feed, real onchain hook
 * status), and a slim epoch strip. All data comes from /api/fleet + /api/hook.
 */
export function TradingFloor() {
  const fleet = useFleet();
  const [selectedId, setSelectedId] = useState("guard-01");
  const [tab, setTab] = useState<TabId>("ledger");
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  const onTabKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const idx = TABS.findIndex((t) => t.id === tab);
    const next = e.key === "ArrowRight" ? (idx + 1) % TABS.length : (idx - 1 + TABS.length) % TABS.length;
    const nextTab = TABS[next]!;
    setTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  };

  if (fleet.loading && !fleet.data) {
    return <FloorSkeleton />;
  }

  if (fleet.error && !fleet.data) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-pruned/30 bg-pruned/5 px-6 py-20 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-pruned">
            Fleet API unreachable
          </p>
          <p className="max-w-md text-[13px] text-ink-muted">{fleet.error}</p>
          <CtaButton size="sm" onClick={fleet.refresh}>
            Retry
          </CtaButton>
        </div>
      </div>
    );
  }

  if (!fleet.data) {
    return <FloorSkeleton />;
  }

  return (
    <TradingFloorContent
      fleet={fleet.data}
      refreshing={fleet.refreshing}
      onRefresh={fleet.refresh}
      selectedId={selectedId}
      onSelect={setSelectedId}
      tab={tab}
      setTab={setTab}
      tabRefs={tabRefs}
      onTabKeyDown={onTabKeyDown}
    />
  );
}

function FloorSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6 lg:px-8" aria-busy="true" aria-label="Loading the trading floor">
      <div className="mb-6 h-16 animate-pulse rounded-lg bg-surface" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-lg bg-surface" />
        ))}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(300px,340px)_1fr]">
        <div className="h-[560px] animate-pulse rounded-lg bg-surface" />
        <div className="h-[560px] animate-pulse rounded-lg bg-surface" />
      </div>
      <div className="mt-5 h-20 animate-pulse rounded-lg bg-surface" />
    </div>
  );
}

function TradingFloorContent({
  fleet,
  refreshing,
  onRefresh,
  selectedId,
  onSelect,
  tab,
  setTab,
  tabRefs,
  onTabKeyDown,
}: {
  fleet: WebFleetDTO;
  refreshing: boolean;
  onRefresh: () => void;
  selectedId: string;
  onSelect: (id: string) => void;
  tab: TabId;
  setTab: (t: TabId) => void;
  tabRefs: React.RefObject<Partial<Record<TabId, HTMLButtonElement | null>>>;
  onTabKeyDown: (e: React.KeyboardEvent) => void;
}) {
  const decisionCount = fleet.agents.reduce((n, s) => n + s.decisionCount, 0);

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
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onRefresh}
            className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted transition-colors duration-100 hover:text-ink"
            aria-label="Refresh fleet data"
          >
            {refreshing ? "syncing…" : "synced"}
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-edge bg-surface px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
            {fleet.source === "desk-server" ? "live feed" : "engine snapshot"}
          </span>
        </div>
      </header>

      {!fleet.mirrorConfigured && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber/30 bg-amber/5 px-4 py-3">
          <p className="text-[12px] leading-relaxed text-ink-muted">
            <span className="font-mono text-amber">Live feed not connected.</span> The fleet
            serves zero books — set{" "}
            <code className="font-mono text-ink">HEDERA_MIRROR_URL</code> +{" "}
            <code className="font-mono text-ink">HCS_TOPIC_ID</code> to stream real HCS events
            into the engine.
          </p>
        </div>
      )}

      <KpiBar fleet={fleet} decisionCount={decisionCount} />

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(300px,340px)_1fr]">
        {/* Fleet identity */}
        <Panel kicker="ENSv2" title="Fleet" bodyClassName="flex flex-col">
          <FleetTree fleet={fleet} selectedId={selectedId} onSelect={onSelect} />
        </Panel>

        {/* One tabbed activity panel */}
        <Panel
          kicker="Activity"
          title={<span className="sr-only">Fleet activity</span>}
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
            <PnlLedger events={fleet.auditTrail} className="h-full" />
          </div>
          <div
            id="floor-tab-hcs"
            role="tabpanel"
            aria-label="HCS audit feed"
            hidden={tab !== "hcs"}
            className={cn("min-h-0 flex-1 flex-col", tab === "hcs" ? "flex" : "hidden")}
          >
            <HcsFeed events={fleet.auditTrail} topicId={fleet.topicId ?? "not-configured"} className="h-full" />
          </div>
          <div
            id="floor-tab-guardrail"
            role="tabpanel"
            aria-label="Onchain guardrail status"
            hidden={tab !== "guardrail"}
            className={cn("min-h-0 flex-1 overflow-y-auto", tab === "guardrail" ? "flex flex-col" : "hidden")}
          >
            <OnchainGuardrail />
          </div>
        </Panel>
      </div>

      {/* Epoch strip */}
      <Panel kicker="Evolution engine" className="mt-5">
        <EvolutionControls onSettled={onRefresh} />
      </Panel>
    </div>
  );
}
