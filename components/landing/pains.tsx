import { Flame, Lock, EyeOff } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { Section, SectionHeading } from "@/components/ui/section";
import { NoLedgerMini, ConfigCapMini, BlindLedgerMini, SpecChips } from "@/components/landing/pain-visuals";

const PAINS = [
  {
    icon: Flame,
    title: "Agents burn credits with no ledger",
    body: "Agents call LLMs and price feeds with nothing watching. Costs surface as a month-end invoice surprise.",
    visual: <NoLedgerMini />,
    chips: ["COST_INFERENCE unlogged"],
  },
  {
    icon: Lock,
    title: "Risk caps live in a config file",
    body: "Limits written in app code are bypassed by the very process they protect. Guardrails belong in the pool.",
    visual: <ConfigCapMini />,
    chips: ["maxSwapAmount — advisory"],
  },
  {
    icon: EyeOff,
    title: "Nobody can verify who paid whom",
    body: "Offchain accounting can't prove provenance — self-dealing looks identical to real counterparty revenue.",
    visual: <BlindLedgerMini />,
    chips: ["counterparty — unverifiable"],
  },
] as const;

export function Pains() {
  return (
    <Section className="border-t border-edge">
      <SectionHeading
        eyebrow="The problem"
        title="Autonomous agents are cost centers today."
        lead="Every demo at this hackathon will show an agent that talks. Almost none will show one that survives an audit of its own economics. Three failure modes kill agent fleets:"
      />
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {PAINS.map((pain, i) => (
          <Reveal key={pain.title} delay={i * 0.08}>
            <article className="flex h-full flex-col rounded-lg border border-edge bg-surface p-5">
              {/* Mini failure-state surface */}
              <div className="transition-transform duration-200 ease-out group-hover:-translate-y-0.5 motion-safe:transition-transform">
                {pain.visual}
              </div>

              <div className="mt-5 flex items-center justify-between">
                <span className="grid size-9 place-items-center rounded-md border border-edge-strong bg-elevated text-amber">
                  <pain.icon className="size-4.5" strokeWidth={1.75} aria-hidden />
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                  ✕0{i + 1}
                </span>
              </div>
              <h3 className="mt-3.5 font-display text-lg font-semibold tracking-tight">
                {pain.title}
              </h3>
              <p className="mt-2 flex-1 text-[13px] leading-relaxed text-ink-muted">
                {pain.body}
              </p>
              <SpecChips items={pain.chips} />
            </article>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}
