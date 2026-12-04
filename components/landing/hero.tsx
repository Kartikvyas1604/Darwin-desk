import { ArrowDown, MoveRight } from "lucide-react";
import { CtaLink } from "@/components/ui/cta";
import { Badge } from "@/components/ui/badge";
import { FleetConstellationLazy } from "@/components/three/fleet-constellation-lazy";
import { HeroKpis } from "@/components/landing/hero-kpis";
import { computeFleetSnapshot, generateLedger } from "@/lib/fleet";

export function Hero() {
  const snapshot = computeFleetSnapshot(generateLedger());
  const active = snapshot.agents.filter((s) => s.agent.status === "ACTIVE").length;
  const pruned = snapshot.agents.filter((s) => s.agent.status === "PRUNED").length;

  return (
    <section className="relative overflow-hidden">
      {/* Backdrops */}
      <div className="grid-texture pointer-events-none absolute inset-0" aria-hidden />
      <div className="scanline pointer-events-none absolute inset-0" aria-hidden />
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_70%_40%,color-mix(in_oklab,var(--phosphor)_7%,transparent),transparent_70%)]"
        aria-hidden
      />

      {/* 3D constellation — soft radial mask dissolves the canvas edges */}
      <FleetConstellationLazy className="pointer-events-none absolute inset-y-0 right-0 -z-0 hidden h-full w-[46%] [mask-image:radial-gradient(ellipse_78%_78%_at_50%_50%,black_62%,transparent_97%)] [-webkit-mask-image:radial-gradient(ellipse_78%_78%_at_50%_50%,black_62%,transparent_97%)] lg:block xl:w-[54%]" />

      <div className="relative mx-auto flex min-h-[calc(100svh-3.5rem)] w-full max-w-7xl flex-col justify-center px-4 py-16 md:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-phosphor">
            <span className="pulse-dot size-1.5 rounded-full bg-phosphor text-phosphor" aria-hidden />
            Live fleet · Epoch {snapshot.epoch} · ETHGlobal Agentic Markets
          </p>

          <h1 className="mt-6 font-display text-[clamp(44px,8vw,88px)] font-bold leading-[0.98] tracking-[-0.03em]">
            Survival of
            <br />
            the <span className="text-phosphor">profitable</span>.
          </h1>

          <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-ink/90 md:text-[17px]">
            DarwinDesk runs an evolutionary fleet of self-funding DeFi agents on Hedera x402,
            ENSv2 and Uniswap v4. Each agent owns its own account, earns real counterparty
            revenue, pays for its own inference — and gets{" "}
            <span className="text-phosphor">pruned from the namespace</span> when its net P&L
            turns negative.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <CtaLink href="/floor" size="lg">
              Open Trading Floor
              <MoveRight className="size-4" aria-hidden />
            </CtaLink>
            <CtaLink href="/evolution" variant="ghost" size="lg">
              How evolution works
            </CtaLink>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <Badge tone="phosphor">Hedera x402</Badge>
            <Badge>ENSv2 · ENSIP-25/26/31</Badge>
            <Badge tone="evm">Uniswap v4 Hook</Badge>
          </div>
        </div>

        {/* KPI strip */}
        <HeroKpis
          netPnlMicroUsd={snapshot.totals.netPnlMicroUsd.toString()}
          externalRevenueMicroUsd={snapshot.externalRevenueMicroUsd.toString()}
          active={active}
          pruned={pruned}
          stateHash={snapshot.stateHash}
        />

        <p className="mt-8 hidden items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-ink-muted md:flex">
          Scroll
          <ArrowDown className="size-3.5 motion-safe:animate-bounce" aria-hidden />
        </p>
      </div>
    </section>
  );
}
