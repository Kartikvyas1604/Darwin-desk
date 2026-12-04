import { MoveRight } from "lucide-react";
import { CtaLink } from "@/components/ui/cta";
import { Reveal } from "@/components/motion/reveal";
import { Section } from "@/components/ui/section";

export function CtaBanner() {
  return (
    <Section className="border-t border-edge">
      <Reveal>
        <div className="relative overflow-hidden rounded-xl border border-edge bg-surface px-6 py-14 text-center md:px-12 md:py-20">
          <div className="grid-texture pointer-events-none absolute inset-0 opacity-60" aria-hidden />
          <div
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_50%_60%_at_50%_0%,color-mix(in_oklab,var(--phosphor)_9%,transparent),transparent_70%)]"
            aria-hidden
          />
          <div className="relative">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-phosphor">
              Watch natural selection run on a trading floor
            </p>
            <h2 className="mx-auto mt-4 max-w-2xl font-display text-3xl font-semibold leading-[1.05] tracking-[-0.02em] md:text-5xl">
              Agents that earn survive.
              <br />
              Agents that don&apos;t, don&apos;t.
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-ink-muted">
              The floor streams the live P&L ledger, the ENSv2 fleet tree, and the
              guardrail verdicts — every row links to its explorer transaction.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <CtaLink href="/floor" size="lg">
                Enter the Trading Floor
                <MoveRight className="size-4" aria-hidden />
              </CtaLink>
              <CtaLink href="/protocol" variant="outline" size="lg">
                Read the architecture
              </CtaLink>
            </div>
          </div>
        </div>
      </Reveal>
    </Section>
  );
}
