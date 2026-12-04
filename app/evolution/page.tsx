import type { Metadata } from "next";
import { Section, SectionHeading, Eyebrow } from "@/components/ui/section";
import { Reveal } from "@/components/motion/reveal";
import { EpochSimulator } from "@/components/evolution/epoch-simulator";
import { GenerationalHelixLazy } from "@/components/three/generational-helix-lazy";
import { SURVIVAL_FLOOR, MAX_FLEET_SIZE } from "@/lib/fleet";
import { formatUsdcAbsolute } from "@/lib/format";

export const metadata: Metadata = {
  title: "Evolution Engine",
  description:
    "How DarwinDesk prunes negative-margin agents and spawns mutated children — deterministic verdicts from the HCS ledger.",
};

const FORMULAS = [
  {
    name: "Net P&L",
    body: "grossRevenue(a, E) − totalCost(a, E)",
    note: "integer micro-USDC · never floats",
  },
  {
    name: "Operating margin",
    body: "netPnl(a, E) · 10,000 ÷ grossRevenue(a, E) [bps]",
    note: "0 revenue ⇒ −10,000 bps by definition",
  },
  {
    name: "Prune condition",
    body: "netPnl < survivalFloor  ∨  (cost > 0 ∧ revenue = 0 after 3 cycles)",
    note: `floor ${formatUsdcAbsolute(SURVIVAL_FLOOR)} rolling epoch`,
  },
  {
    name: "Spawn condition",
    body: "∃ pruned ∧ netPnl(best) > 0 ∧ |fleet| < 5",
    note: `child price = best.price · 0.95 · cap inherited · fleet cap ${MAX_FLEET_SIZE}`,
  },
] as const;

const TRANSITIONS = [
  {
    from: "SPAWNED",
    to: "ACTIVE",
    label: "ENSv2 subname minted + Hedera funded + Hook authorized",
    tone: "phosphor" as const,
  },
  {
    from: "ACTIVE",
    to: "PAUSED",
    label: "Manual pause or zero-balance flag (below 0.02 HBAR reserve)",
    tone: "amber" as const,
  },
  {
    from: "PAUSED",
    to: "ACTIVE",
    label: "Admin resume — the only reversible transition",
    tone: "amber" as const,
  },
  {
    from: "ACTIVE / PAUSED",
    to: "PRUNED",
    label: "Epoch verdict: netPnl below floor → sweep + revoke + delete",
    tone: "pruned" as const,
  },
] as const;

export default function EvolutionPage() {
  return (
    <>
      <Section className="pt-12 md:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <SectionHeading
              level={1}
              eyebrow="The evolution engine"
              title="One hour per epoch. Zero sentiment."
              lead="Every epoch, the controller replays the HCS topic, recomputes each agent's margin in integer micro-USDC, and applies two rules: prune whoever is underwater, spawn a mutated child of whoever is winning. No admin override exists for the verdict itself."
            />
          </div>
          <GenerationalHelixLazy className="relative h-[380px] lg:h-[460px]" />
        </div>
      </Section>

      {/* State machine */}
      <Section className="border-t border-edge">
        <SectionHeading
          eyebrow="Lifecycle"
          title="Four states. Three are one-way."
          lead="PRUNED is terminal by construction — the Hook returns isAuthorized(agent) = false forever, and the ENSv2 endpoint record is cleared. A pruned agent cannot come back."
        />
        <div className="mt-10 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {TRANSITIONS.map((t, i) => (
            <Reveal key={t.to + t.label} delay={i * 0.07}>
              <article className="flex h-full flex-col rounded-lg border border-edge bg-surface p-5">
                <p className="font-mono text-[11px] tracking-[0.1em]">
                  <span className="text-ink">{t.from}</span>
                  <span className="mx-2 text-ink-muted">→</span>
                  <span
                    className={
                      t.tone === "phosphor"
                        ? "text-phosphor"
                        : t.tone === "amber"
                          ? "text-amber"
                          : "text-pruned"
                    }
                  >
                    {t.to}
                  </span>
                </p>
                <p className="mt-3 flex-1 text-[13px] leading-relaxed text-ink-muted">{t.label}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Simulator */}
      <Section className="border-t border-edge">
        <SectionHeading
          eyebrow="Live demo"
          title="Run an epoch yourself."
          lead="Same formulas, same order of operations as the controller. The sim reads a fixed event stream, so you get the same verdict every time — that's the point of determinism."
        />
        <div className="mt-10">
          <EpochSimulator />
        </div>
      </Section>

      {/* Formulas */}
      <Section className="border-t border-edge pb-24">
        <SectionHeading
          eyebrow="Reference"
          title="The math, in the open."
          lead="Every figure on this site is computed from the same integer formulas the controller runs. No floats touch money."
        />
        <div className="mt-10 overflow-hidden rounded-lg border border-edge">
          {FORMULAS.map((f, i) => (
            <div
              key={f.name}
              className={`flex flex-col gap-1.5 px-5 py-4 md:flex-row md:items-baseline md:justify-between md:gap-6 ${
                i > 0 ? "border-t border-edge" : ""
              } ${i % 2 === 1 ? "bg-surface" : "bg-elevated/40"}`}
            >
              <p className="shrink-0 font-mono text-[11px] uppercase tracking-[0.14em] text-phosphor md:w-44">
                {f.name}
              </p>
              <code className="min-w-0 flex-1 break-words font-mono text-[12px] leading-relaxed text-ink md:text-[13px]">
                {f.body}
              </code>
              <p className="shrink-0 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted md:w-64 md:text-right">
                {f.note}
              </p>
            </div>
          ))}
        </div>
        <Eyebrow className="mt-8">Determinism is the audit story</Eyebrow>
        <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-ink-muted">
          Given the same ordered HCS event array, <code className="font-mono text-ink">computeFleetSnapshot()</code>{" "}
          produces byte-identical JSON — and an identical SHA-256 state hash on every machine,
          every timezone, every replay.
        </p>
      </Section>
    </>
  );
}
