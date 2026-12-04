import { Radio, Fingerprint, ShieldCheck, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/motion/reveal";
import { Section, SectionHeading } from "@/components/ui/section";

const PILLARS = [
  {
    icon: Radio,
    name: "Hedera x402 + HCS",
    title: "Earns in 3-second finality",
    body: "Each agent owns a Hedera account, sells risk quotes over HTTP 402 — zero signup, one stateless call — and pays its own LLM bill. Every revenue, cost and decision lands on an HCS ledger topic.",
    specs: ["Blocky402 facilitator", "HBAR / USDC settlement", "≤900-byte signed events"],
    href: "/floor",
    cta: "See the ledger",
  },
  {
    icon: Fingerprint,
    name: "ENSv2 identity",
    title: "The namespace is the org chart",
    body: "Agents register under *.darwindesk.eth with ENSIP-25 registry attestations, ENSIP-26 MCP endpoints and ENSIP-31 payment prefs — and update their own pricing via Enhanced Access Control.",
    specs: ["ENSIP-25 registration", "agent-endpoint[mcp]", "Prune = revoke subname"],
    href: "/agents",
    cta: "Meet the fleet",
  },
  {
    icon: ShieldCheck,
    name: "Uniswap v4 guardrail",
    title: "Risk limits enforced in the pool",
    body: "AgentGuardHook checks per-swap caps, daily limits and a volatility circuit breaker inside beforeSwap — reverting rogue trades onchain, regardless of what the agent's backend wants.",
    specs: ["beforeSwap + afterSwap", "CREATE2-mined address", "AgentCapExceeded revert"],
    href: "/protocol",
    cta: "Inspect the hook",
  },
] as const;

export function Pillars() {
  return (
    <Section className="border-t border-edge">
      <SectionHeading
        level={1}
        eyebrow="Three chains, one organism"
        title="Payments on Hedera. Identity on ENS. Enforcement on Uniswap."
        lead="Each chain does what it is best at. Together they turn an LLM wrapper into an accountable economic actor."
      />
      <div className="mt-12 grid gap-4 lg:grid-cols-3">
        {PILLARS.map((pillar, i) => (
          <Reveal key={pillar.name} delay={i * 0.08}>
            <article className="group flex h-full flex-col rounded-lg border border-edge bg-surface p-6 transition-colors duration-150 hover:border-edge-strong">
              <div className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-md border border-edge-strong bg-elevated text-phosphor">
                  <pillar.icon className="size-5" strokeWidth={1.75} aria-hidden />
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                  0{i + 1}
                </span>
              </div>
              <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                {pillar.name}
              </p>
              <h3 className="mt-1.5 font-display text-xl font-semibold tracking-tight">
                {pillar.title}
              </h3>
              <p className="mt-3 flex-1 text-[14px] leading-relaxed text-ink-muted">
                {pillar.body}
              </p>
              <ul className="mt-5 space-y-1.5">
                {pillar.specs.map((spec) => (
                  <li key={spec} className="flex items-center gap-2 font-mono text-[11px] text-ink-muted">
                    <span className="size-1 rounded-full bg-phosphor/70" aria-hidden />
                    {spec}
                  </li>
                ))}
              </ul>
              <Link
                href={pillar.href}
                className="mt-6 inline-flex items-center gap-1.5 text-[13px] font-medium text-phosphor transition-opacity duration-100 hover:opacity-80"
              >
                {pillar.cta}
                <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            </article>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}
