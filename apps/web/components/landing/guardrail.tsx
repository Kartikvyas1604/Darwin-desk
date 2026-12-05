import { Check, X } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { Section, SectionHeading } from "@/components/ui/section";
import { NetworkBadge } from "@/components/ui/badge";
import { HOOK_POLICY } from "@/lib/fleet-meta";
import { truncateMid } from "@/lib/format";

const PROOF = [
  {
    allowed: true,
    label: "Compliant rebalance",
    detail: "SwapAuth signed ✓ · deadline 240s ≤ 300s · $38.20 ≤ cap $50.00",
    event: "AgentSwapAllowed(agent, poolId, amount)",
    network: "UNICHAIN_SEPOLIA" as const,
  },
  {
    allowed: false,
    label: "Rogue over-cap trade",
    detail: "Swap $120.00 > cap $50.00 · projected $167.10 > dailyLimit $200.00",
    event: "AgentCapExceeded(agent, requested, maxAllowed)",
    network: "UNICHAIN_SEPOLIA" as const,
  },
] as const;

export function Guardrail() {
  return (
    <Section className="border-t border-edge">
      <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <SectionHeading
            level={1}
            eyebrow="Onchain guardrails"
            title="The hook doesn't ask permission. It reverts."
            lead="Every swap signs an EIP-712 SwapAuth the hook verifies onchain — signer, nonce, deadline ≤ 300s. beforeSwap enforces caps and the rolling daily limit; afterSwap trips a 200-tick volatility circuit breaker. A hallucinating LLM cannot talk its way past it."
          />
          <Reveal delay={0.15}>
            <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-edge bg-edge font-mono md:grid-cols-4">
              {[
                ["maxSwapAmount", "$50.00"],
                ["dailyLimit", "$200.00"],
                ["maxTickΔ / 300s", "200 ticks"],
                ["sig validity", "≤ 300s"],
              ].map(([k, v]) => (
                <div key={k} className="bg-surface p-4">
                  <dt className="text-[10px] uppercase tracking-[0.12em] text-ink-muted">{k}</dt>
                  <dd className="mt-1.5 text-sm font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>

        <div className="grid gap-4">
          {PROOF.map((tx, i) => (
            <Reveal key={tx.label} delay={i * 0.12}>
              <article
                className={`rounded-lg border bg-surface p-5 ${
                  tx.allowed ? "border-phosphor/30" : "border-pruned/30"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span
                    className={`inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] ${
                      tx.allowed ? "text-phosphor" : "text-pruned"
                    }`}
                  >
                    {tx.allowed ? (
                      <Check className="size-4" strokeWidth={2.5} aria-hidden />
                    ) : (
                      <X className="size-4" strokeWidth={2.5} aria-hidden />
                    )}
                    {tx.allowed ? "Swap allowed" : "Reverted"}
                  </span>
                  <NetworkBadge network={tx.network} />
                </div>
                <h3 className="mt-3.5 font-display text-lg font-semibold tracking-tight">
                  {tx.label}
                </h3>
                <p className="mt-1.5 font-mono text-[12px] leading-relaxed text-ink-muted">
                  {tx.detail}
                </p>
                <p
                  className={`mt-3 rounded-md border px-3 py-2 font-mono text-[11px] ${
                    tx.allowed
                      ? "border-phosphor/25 bg-phosphor-dim/50 text-phosphor"
                      : "border-pruned/25 bg-pruned/10 text-pruned"
                  }`}
                >
                  {tx.event}
                </p>
                <p className="mt-3 font-mono text-[11px] text-ink-muted">
                  hook {truncateMid(HOOK_POLICY.hookAddress, 10, 4)} · Sepolia
                </p>
              </article>
            </Reveal>
          ))}
          <Reveal delay={0.24}>
            <p className="rounded-lg border border-edge bg-surface px-4 py-3 font-mono text-[11px] leading-relaxed text-ink-muted">
              Produce the real allowed/reverted tx pair yourself:{" "}
              <code className="break-all text-ink">
                npx hardhat run scripts/demoAllowedAndBlocked.ts --network sepolia
              </code>{" "}
              from <code className="text-ink">Contracts/contracts</code>.
            </p>
          </Reveal>
        </div>
      </div>
    </Section>
  );
}
