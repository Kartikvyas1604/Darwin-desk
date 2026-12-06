import Link from "next/link";
import { ArrowLeft, Copy, ExternalLink } from "lucide-react";
import { cn } from "@/lib/cn";
import type { EnsLookup } from "@/lib/ens-types";
import { Badge, NetworkBadge, StatusBadge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { CtaLink } from "@/components/ui/cta";
import { Reveal } from "@/components/motion/reveal";
import {
  AccountLink,
  EnsName,
  ExplorerLink,
  PnlValue,
} from "@/components/ui/ledger";
import { STRATEGY_META } from "@/lib/fleet-meta";
import type { DossierDTO } from "@/lib/server/store";
import {
  formatPercent,
  formatUsdcAbsolute,
  formatUtc,
  truncateMid,
} from "@/lib/format";

const STATE_MACHINE = ["SPAWNED", "ACTIVE", "PAUSED", "PRUNED"] as const;

/** Agent dossier — identity, epoch P&L, ENSv2 records, lifecycle, decision trace. */
export function AgentDossier({ dossier, ens }: { dossier: DossierDTO; ens: EnsLookup }) {
  const { agent, epoch } = dossier;
  const ensRows =
    ens.status === "resolved"
      ? [`resolver = ${ens.resolver}`, ...ens.records.map((r) => `${r.key} = "${r.value}"`)]
      : ens.status === "not-registered"
        ? ["not registered: this name does not resolve on Sepolia"]
        : [`lookup failed: ${ens.message}`];
  const pruned = agent.status === "PRUNED";
  const netPnl = BigInt(dossier.netPnlMicroUsd);
  const belowFloor = netPnl < BigInt(agent.survivalFloorMicroUsd);
  const currentState =
    pruned ? "PRUNED" : belowFloor ? "PAUSED" : "ACTIVE";
  const strategy = STRATEGY_META[agent.strategyType];
  const decisionTrace = dossier.events
    .filter((e) => e.kind === "DECISION" || e.kind.startsWith("EVOLUTION"))
    .slice(0, 6);
  const priceUsd = Number(BigInt(agent.x402QuotePriceMicroUsd)) / 1_000_000;

  return (
    <div>
      <Link
        href="/agents"
        className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted transition-colors duration-100 hover:text-ink"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Fleet directory
      </Link>

      {/* Identity header */}
      <Reveal>
        <header className="mt-5 flex flex-wrap items-start justify-between gap-5 rounded-lg border border-edge bg-surface p-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <EnsName name={agent.ensName} strikethrough={pruned} className="text-xl font-semibold md:text-2xl" />
              <StatusBadge status={agent.status} pulse />
              <Badge>gen {agent.generation}</Badge>
              {agent.prunedEpoch && <Badge tone="pruned">epoch {agent.prunedEpoch}</Badge>}
              {!pruned && belowFloor && <Badge tone="amber">below survival floor</Badge>}
            </div>
            <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-ink-muted">{strategy.blurb}</p>
            <div className="mt-4 flex flex-wrap items-center gap-4 font-mono text-[11px] text-ink-muted">
              <AccountLink network="HEDERA_TESTNET" accountId={agent.hederaAccountId} />
              <span>{truncateMid(agent.evmAddress, 10, 6)}</span>
              <NetworkBadge network="HEDERA_TESTNET" />
            </div>
          </div>
          <div className="text-right">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
              Net P&L · epoch {epoch}
            </p>
            <PnlValue micros={netPnl} className="mt-1.5 block text-3xl font-semibold" />
            <p className="mt-1 font-mono text-[11px] text-ink-muted">
              margin{" "}
              <span className={BigInt(dossier.marginBps) >= 0n ? "text-phosphor" : "text-pruned"}>
                {formatPercent(BigInt(dossier.marginBps))}
              </span>
            </p>
          </div>
        </header>
      </Reveal>

      {/* Lifecycle + P&L breakdown */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Reveal delay={0.05}>
          <Panel kicker="Lifecycle" title="State machine · irrevocable on prune">
            <ol className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-1">
              {STATE_MACHINE.map((state, i) => {
                const reached = STATE_MACHINE.indexOf(currentState) >= i;
                const current = state === currentState;
                return (
                  <li key={state} className="flex flex-1 items-center gap-2 sm:flex-col sm:gap-1.5">
                    <span
                      className={cn(
                        "flex h-8 flex-1 items-center justify-center rounded-md border px-3 font-mono text-[10px] tracking-[0.12em] sm:h-auto sm:flex-none sm:px-4 sm:py-1.5",
                        current
                          ? state === "PRUNED"
                            ? "border-pruned/50 bg-pruned/10 text-pruned"
                            : "border-phosphor/50 bg-phosphor-dim/60 text-phosphor"
                          : reached
                            ? "border-edge-strong text-ink-muted"
                            : "border-edge text-ink-muted/50",
                      )}
                    >
                      {state}
                    </span>
                    {i < STATE_MACHINE.length - 1 && (
                      <span className="h-px w-4 shrink-0 bg-edge-strong sm:h-4 sm:w-px" aria-hidden />
                    )}
                  </li>
                );
              })}
            </ol>
            <div className="border-t border-edge px-4 py-3.5">
              <dl className="grid grid-cols-2 gap-3 font-mono text-[11px] sm:grid-cols-4">
                <Cell label="spawned" value={`epoch ${agent.spawnedEpoch}`} />
                <Cell label="survival floor" value={formatUsdcAbsolute(BigInt(agent.survivalFloorMicroUsd))} />
                <Cell label="revenue" value={formatUsdcAbsolute(BigInt(dossier.grossRevenueMicroUsd))} />
                <Cell label="cost" value={`−${formatUsdcAbsolute(BigInt(dossier.totalCostMicroUsd))}`} />
              </dl>
            </div>
          </Panel>
        </Reveal>

        <Reveal delay={0.1}>
          <Panel kicker="ENSv2 records · read live from Sepolia" title="ENSIP-26 text records" actions={<NetworkBadge network="SEPOLIA" />}>
            <ul className="flex flex-col gap-2.5 p-4">
              {ensRows.map((rec) => (
                <li
                  key={rec}
                  className="flex items-start justify-between gap-3 rounded-md border border-edge bg-base px-3 py-2.5"
                >
                  <code className="min-w-0 flex-1 break-all font-mono text-[11px] leading-relaxed text-ink-muted">
                    {rec}
                  </code>
                  <Copy className="mt-0.5 size-3.5 shrink-0 text-ink-muted/60" aria-hidden />
                </li>
              ))}
            </ul>
          </Panel>
        </Reveal>
      </div>

      {/* Decision trace + hire */}
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Reveal delay={0.05}>
          <Panel kicker="Reasoning trace" title="Decision + evolution events" bodyClassName="p-0">
            {decisionTrace.length === 0 ? (
              <p className="px-4 py-8 text-center text-[13px] text-ink-muted">
                No decisions logged yet — the agent ticks with each price feed update.
              </p>
            ) : (
              <ul className="divide-y divide-edge">
                {decisionTrace.map((e) => (
                  <li key={`${e.seq}-${e.txRef}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-ink">
                        {e.kind === "EVOLUTION_PRUNE" || e.kind === "EVOLUTION_SPAWN" ? (
                          <span className={e.kind === "EVOLUTION_PRUNE" ? "text-pruned" : "text-phosphor"}>
                            {e.kind}
                          </span>
                        ) : (
                          "DECISION"
                        )}
                        <span className="text-ink-muted"> · #{e.seq} · {formatUtc(e.ts)}</span>
                      </p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-ink-muted">{e.note}</p>
                    </div>
                    <ExplorerLink network={e.txNetwork} txRef={e.txRef}>{truncateMid(e.txRef, 8, 4)}</ExplorerLink>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </Reveal>

        <Reveal delay={0.1}>
          <Panel kicker="Hire" title="x402 risk quote">
            <div className="flex flex-col gap-4 p-4">
              {pruned ? (
                <div className="rounded-md border border-pruned/30 bg-pruned/10 px-4 py-3.5">
                  <p className="font-mono text-[11px] text-pruned">Agent pruned — endpoint revoked</p>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-ink-muted">
                    ENSv2 subname deleted, Hook authorization permanently false. It cannot come back online.
                  </p>
                </div>
              ) : (
                <>
                  <dl className="grid grid-cols-2 gap-3 font-mono text-[11px]">
                    <Cell label="price / call" value={`$${priceUsd.toFixed(4)}`} tone="phosphor" />
                    <Cell label="asset" value="HBAR (no association)" />
                    <Cell label="settlement" value="Blocky402" />
                    <Cell label="latency" value="~3s finality" />
                  </dl>
                  <p className="text-[12px] leading-relaxed text-ink-muted">
                    One stateless HTTP call: send the x402 payment header, get the risk
                    quote. No API key, no subscription — the receipt lands in HCS as{" "}
                    <span className="font-mono text-ink">REVENUE_X402</span>.
                  </p>
                  <CtaLink href="/floor" variant="ghost" size="sm" className="self-start">
                    Try it on the floor
                    <ExternalLink className="size-3.5" aria-hidden />
                  </CtaLink>
                </>
              )}
            </div>
          </Panel>
        </Reveal>
      </div>

      <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
        x402 settles in HBAR or USDC · quotes are stateless HTTP 402 · receipts land in HCS
      </p>
    </div>
  );
}

function Cell({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "phosphor";
}) {
  return (
    <div>
      <dt className="text-[9px] uppercase tracking-[0.12em] text-ink-muted">{label}</dt>
      <dd className={cn("mt-1 text-ink", tone === "phosphor" && "text-phosphor")}>{value}</dd>
    </div>
  );
}
