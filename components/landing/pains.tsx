import { Flame, Lock, EyeOff } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { Section, SectionHeading } from "@/components/ui/section";

const PAINS = [
  {
    icon: Flame,
    title: "Agents burn credits with no ledger",
    body: "Unverified wallets call LLMs and price feeds with nobody watching. There is no P&L accountability — just a monthly surprise on the invoice.",
    stat: "COST_INFERENCE — unlogged",
  },
  {
    icon: Lock,
    title: "Risk caps live in a config file",
    body: "Spending limits enforced in application code can be bypassed by the very process they're meant to constrain. Guardrails belong in the pool.",
    stat: "maxSwapAmount — advisory",
  },
  {
    icon: EyeOff,
    title: "Nobody can verify who paid whom",
    body: "Offchain accounting is a black box. Without an immutable, replayable record, self-dealing revenue is indistinguishable from real counterparties.",
    stat: "counterparty — unverifiable",
  },
] as const;

export function Pains() {
  return (
    <Section className="border-t border-edge">
      <SectionHeading
        level={1}
        eyebrow="The problem"
        title="Autonomous agents are cost centers today."
        lead="Every demo at this hackathon will show an agent that talks. Almost none will show one that survives an audit of its own economics. Three failure modes kill agent fleets:"
      />
      <div className="mt-12 grid gap-4 md:grid-cols-3">
        {PAINS.map((pain, i) => (
          <Reveal key={pain.title} delay={i * 0.08}>
            <article className="flex h-full flex-col rounded-lg border border-edge bg-surface p-6">
              <span className="grid size-10 place-items-center rounded-md border border-edge-strong bg-elevated text-amber">
                <pain.icon className="size-5" strokeWidth={1.75} aria-hidden />
              </span>
              <h3 className="mt-5 font-display text-lg font-semibold tracking-tight">
                {pain.title}
              </h3>
              <p className="mt-2.5 flex-1 text-[14px] leading-relaxed text-ink-muted">
                {pain.body}
              </p>
              <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.12em] text-amber">
                {pain.stat}
              </p>
            </article>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}
