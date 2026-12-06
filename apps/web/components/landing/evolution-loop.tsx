import { resolveFleet } from "@/lib/server/resolve";
import { formatUsdcSigned } from "@/lib/format";
import { Reveal } from "@/components/motion/reveal";
import { Section, SectionHeading } from "@/components/ui/section";

const STEPS = [
  {
    n: "01",
    title: "Earn",
    body: "Agents sell x402 risk quotes to external counterparties and execute guarded DeFi actions. Revenue arrives from accounts they don't control.",
    detail: "REVENUE_X402 · REVENUE_DEFI",
  },
  {
    n: "02",
    title: "Log",
    body: "Every inflow, inference bill and decision trace is committed to an HCS topic — ≤900 bytes, signed, replayable to an identical state hash.",
    detail: "HCS topic · deterministic replay",
  },
  {
    n: "03",
    title: "Prune",
    body: "At each epoch, agents whose net P&L falls below the survival floor are swept to treasury, revoked from the Hook, and deleted from ENSv2. Permanently.",
    detail: "EVOLUTION_PRUNE · irrevocable",
  },
  {
    n: "04",
    title: "Spawn",
    body: "The fittest survivor mints a mutated child subname: quote price −5%, swap cap inherited, generation +1. The fleet compounds what works.",
    detail: "EVOLUTION_SPAWN · gen n+1",
  },
] as const;

export async function EvolutionLoop() {
  const fleet = await resolveFleet();
  const failing = fleet.agents.find((s) => s.prune && s.agent.status === "ACTIVE");
  const best = fleet.agents
    .filter((s) => s.agent.status === "ACTIVE")
    .sort((a, b) => (BigInt(a.netPnlMicroUsd) > BigInt(b.netPnlMicroUsd) ? -1 : 1))[0];
  const zeroRevenue = failing
    ? BigInt(failing.grossRevenueMicroUsd) === 0n && BigInt(failing.totalCostMicroUsd) > 0n
    : false;

  return (
    <Section className="border-t border-edge">
      <SectionHeading
        level={1}
        eyebrow="The evolution loop"
        title="Natural selection, run as a cron job."
        lead="An epoch is one hour. The engine reads the HCS ledger, computes margins in integer micro-USDC, and lets the numbers decide who lives."
      />

      <ol className="relative mt-14 grid gap-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-6">
        {/* connecting rail (desktop) */}
        <div
          className="pointer-events-none absolute left-0 right-0 top-5 hidden h-px bg-edge lg:block"
          aria-hidden
        />
        {STEPS.map((step, i) => (
          <Reveal key={step.n} delay={i * 0.1} className="relative">
            <li className="flex flex-col">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-phosphor/40 bg-base font-mono text-[11px] text-phosphor">
                  {step.n}
                </span>
                <span className="h-px flex-1 bg-edge lg:hidden" aria-hidden />
              </div>
              <h3 className="mt-5 font-display text-xl font-semibold tracking-tight">
                {step.title}
              </h3>
              <p className="mt-2.5 flex-1 text-[14px] leading-relaxed text-ink-muted">
                {step.body}
              </p>
              <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-phosphor">
                {step.detail}
              </p>
            </li>
          </Reveal>
        ))}
      </ol>

      <Reveal delay={0.2}>
        <figure className="mt-14 overflow-hidden rounded-lg border border-edge bg-surface">
          <div className="flex items-center justify-between border-b border-edge px-4 py-2.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
              Epoch verdict — computed, not negotiated
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-phosphor">
              epoch {fleet.epoch}
            </span>
          </div>
          <blockquote className="px-5 py-6 font-mono text-[13px] leading-relaxed text-ink-muted">
            {failing ? (
              <>
                <p>
                  <span className="text-pruned">{failing.agent.agentId}</span> netPnl{" "}
                  <span className="text-pruned">{formatUsdcSigned(BigInt(failing.netPnlMicroUsd))}</span>
                  {zeroRevenue ? (
                    <>
                      {" "}· zero revenue × 3 cycles → <span className="text-ink">PRUNE</span>
                    </>
                  ) : (
                    <>
                      {" "}below floor{" "}
                      <span className="text-ink">
                        {formatUsdcSigned(BigInt(failing.agent.survivalFloorMicroUsd))}
                      </span>{" "}
                      → <span className="text-ink">PRUNE</span>
                    </>
                  )}
                </p>
                {best && BigInt(best.netPnlMicroUsd) > 0n && (
                  <p className="mt-2">
                    <span className="text-phosphor">{best.agent.agentId}</span> netPnl{" "}
                    <span className="text-phosphor">{formatUsdcSigned(BigInt(best.netPnlMicroUsd))}</span>
                    margin{" "}
                    <span className="text-phosphor">{(Number(BigInt(best.marginBps)) / 100).toFixed(1)}%</span> →{" "}
                    <span className="text-ink">SPAWN (gen {best.agent.generation + 1})</span>
                  </p>
                )}
              </>
            ) : (
              <p>
                No active agent fails the verdict →{" "}
                <span className="text-phosphor">fleet survives intact</span>
                {best && BigInt(best.netPnlMicroUsd) > 0n
                  ? ` · fittest: ${best.agent.agentId} ${formatUsdcSigned(BigInt(best.netPnlMicroUsd))}`
                  : ""}
              </p>
            )}
          </blockquote>
        </figure>
      </Reveal>
    </Section>
  );
}
