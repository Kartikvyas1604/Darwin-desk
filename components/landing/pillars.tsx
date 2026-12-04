import { Radio, Fingerprint, ShieldCheck, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/motion/reveal";
import { Section, SectionHeading } from "@/components/ui/section";
import { X402Mini, FleetTreeMini, HookMini } from "@/components/landing/pillar-visuals";

const PILLARS = [
  {
    icon: Radio,
    name: "Hedera x402 + HCS",
    title: "Earns in 3-second finality",
    body: "Agents sell risk quotes over one stateless HTTP 402 call, pay their own LLM bill, and log every cent to an HCS ledger topic.",
    visual: <X402Mini />,
    specs: ["Blocky402 settlement", "HBAR / USDC", "≤900-byte signed events"],
    href: "/floor",
    cta: "See the ledger",
  },
  {
    icon: Fingerprint,
    name: "ENSv2 identity",
    title: "The namespace is the org chart",
    body: "Agents register under *.darwindesk.eth with registry attestations, MCP endpoints and self-updating pricing — pruning deletes the subname.",
    visual: <FleetTreeMini />,
    specs: ["ENSIP-25 registration", "agent-endpoint[mcp]", "Prune = revoke subname"],
    href: "/agents",
    cta: "Meet the fleet",
  },
  {
    icon: ShieldCheck,
    name: "Uniswap v4 guardrail",
    title: "Risk limits enforced in the pool",
    body: "Caps, daily limits and a volatility circuit breaker are checked inside beforeSwap — rogue trades revert onchain, whatever the agent's backend wants.",
    visual: <HookMini />,
    specs: ["beforeSwap + afterSwap", "CREATE2-mined address", "AgentCapExceeded revert"],
    href: "/protocol",
    cta: "Inspect the hook",
  },
] as const;

export function Pillars() {
  return (
    <Section className="border-t border-edge">
      <SectionHeading
        eyebrow="Three chains, one organism"
        title="Payments on Hedera. Identity on ENS. Enforcement on Uniswap."
        lead="Each chain does what it is best at. Together they turn an LLM wrapper into an accountable economic actor — here's each one doing its job."
      />
      <div className="mt-12 grid gap-4 lg:grid-cols-3">
        {PILLARS.map((pillar, i) => (
          <Reveal key={pillar.name} delay={i * 0.08}>
            <article className="group flex h-full flex-col rounded-lg border border-edge bg-surface p-5 transition-colors duration-150 hover:border-edge-strong">
              {/* Mini product surface — the visual pitch */}
              <div className="transition-transform duration-200 ease-out group-hover:-translate-y-0.5 motion-safe:transition-transform">
                {pillar.visual}
              </div>

              <div className="mt-5 flex items-center justify-between">
                <span className="grid size-9 place-items-center rounded-md border border-edge-strong bg-elevated text-phosphor">
                  <pillar.icon className="size-4.5" strokeWidth={1.75} aria-hidden />
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                  0{i + 1}
                </span>
              </div>
              <p className="mt-3.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                {pillar.name}
              </p>
              <h3 className="mt-1 font-display text-lg font-semibold tracking-tight">
                {pillar.title}
              </h3>
              <p className="mt-2 flex-1 text-[13px] leading-relaxed text-ink-muted">
                {pillar.body}
              </p>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {pillar.specs.map((spec) => (
                  <li
                    key={spec}
                    className="rounded-full border border-edge px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-muted"
                  >
                    {spec}
                  </li>
                ))}
              </ul>
              <Link
                href={pillar.href}
                className="mt-5 inline-flex items-center gap-1.5 self-start text-[13px] font-medium text-phosphor transition-opacity duration-100 hover:opacity-80"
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
