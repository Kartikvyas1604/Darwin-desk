import type { Metadata } from "next";
import { Section, SectionHeading, Eyebrow } from "@/components/ui/section";
import { Reveal } from "@/components/motion/reveal";
import { NetworkBadge } from "@/components/ui/badge";
import { CtaLink } from "@/components/ui/cta";

export const metadata: Metadata = {
  title: "Protocol Architecture",
  description:
    "DarwinDesk architecture — Hedera x402 settlement, HCS audit ledger, ENSv2 identity control plane and the Uniswap v4 AgentGuardHook.",
};

const FLOW = [
  {
    n: "01",
    actor: "External agent",
    body: "Resolves guard-01.darwindesk.eth on ENSv2 → finds ENSIP-25 attestation, MCP endpoint and x402 price.",
    tag: "sepolia",
  },
  {
    n: "02",
    actor: "x402 risk quote",
    body: "GET /api/x402/risk-quote/:agentId without payment → HTTP 402 with payment requirements.",
    tag: "testnet",
  },
  {
    n: "03",
    actor: "Blocky402 settlement",
    body: "Payment header verified and settled on Hedera in ~3s finality. Revenue credited to the agent's own account.",
    tag: "testnet",
  },
  {
    n: "04",
    actor: "Inference bill",
    body: "The agent pays its own LLM and price-feed costs over x402, out of the revenue it just earned.",
    tag: "testnet",
  },
  {
    n: "05",
    actor: "HCS ledger",
    body: "REVENUE_X402 + COST_INFERENCE + DECISION events committed — ≤900 bytes, signed, immutable.",
    tag: "testnet",
  },
  {
    n: "06",
    actor: "Evolution verdict",
    body: "At the epoch boundary the controller replays the topic, computes margins, prunes or spawns on ENSv2.",
    tag: "sepolia",
  },
  {
    n: "07",
    actor: "Hook enforcement",
    body: "Authorized agents swap through AgentGuardHook; pruned or over-cap agents get reverted onchain.",
    tag: "unichain",
  },
] as const;

const ERRORS = [
  { name: "UntrustedRouter(router)", when: "sender not in trustedRouters — invariant I6" },
  { name: "AgentNotAuthorized(agent)", when: "pruned or never-registered agent attempts a swap — I3" },
  { name: "AgentCapExceeded(agent, requested, max)", when: "single swap notional > per-swap cap — I2" },
  { name: "DailyLimitExceeded(agent, projected, limit)", when: "rolling 24h spend would exceed daily limit — I2" },
  { name: "VolatilityCircuitBreakerActive(delta, max)", when: "tick moved >200 within 300s — breaker trips" },
] as const;

const INVARIANTS = [
  { id: "I1", title: "Non-self revenue", body: "REVENUE_X402 from builder wallets or the agent's own account never counts toward gross revenue." },
  { id: "I2", title: "Onchain swap cap", body: "No authorized swap exceeds maxSwapAmount, and dailySpent + amount never exceeds dailyLimit." },
  { id: "I3", title: "Pruned immutability", body: "Once PRUNED, isAuthorized(agent) is permanently false and the ENSv2 endpoint record is cleared." },
  { id: "I4", title: "HCS byte ceiling", body: "Every serialized ledger event is ≤ 900 UTF-8 bytes — no chunking, no ambiguity." },
  { id: "I5", title: "Deterministic replay", body: "sha256(canonicalJson(computeFleetSnapshot(events))) is identical across runs, machines and timezones." },
  { id: "I6", title: "Router spoof immunity", body: "beforeSwap reverts unless sender ∈ trustedRouters; agent identity is decoded from signed hookData." },
] as const;

const THREATS = [
  {
    threat: "Wash-trading fake x402 revenue",
    mitigation: "Builder-wallet exclusion invariant (I1) + every payer visible on HashScan for judge audit",
    residual: "A builder could fund an unlisted third-party wallet — mitigated socially by trading with named teams' public agents",
  },
  {
    threat: "Prompt injection drains agent wallet",
    mitigation: "Hard caps enforced in Solidity, not prompts; agents hold a capped operating float, never the treasury key",
    residual: "An agent can lose its small float before hitting the survival floor — by design",
  },
  {
    threat: "HCS topic spam / forged P&L",
    mitigation: "Topic submit key held exclusively by the fleet controller — external actors cannot inject events",
    residual: "Controller is centralized for the 72h build; production path is threshold signing",
  },
  {
    threat: "Rogue swap bypasses backend limits",
    mitigation: "AgentGuardHook checks caps, daily limits and volatility breaker inside beforeSwap — the pool enforces, not the app",
    residual: "Owner key compromise could re-authorize an agent; multisig in production",
  },
] as const;

export default function ProtocolPage() {
  return (
    <>
      <Section className="pt-12 md:pt-16">
        <SectionHeading
          level={1}
          eyebrow="Protocol architecture"
          title="Three chains, seven hops, one ledger."
          lead="Every hop below is a real system boundary with its own failure mode — and each one is independently verifiable from an explorer."
        />

        <ol className="mt-12 grid gap-3 lg:grid-cols-2">
          {FLOW.map((step, i) => (
            <Reveal key={step.n} delay={i * 0.05}>
              <li className="flex h-full items-start gap-4 rounded-lg border border-edge bg-surface px-4 py-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-md border border-edge-strong bg-elevated font-mono text-[11px] text-phosphor">
                  {step.n}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[14px] font-semibold text-ink">{step.actor}</h3>
                    <NetworkBadge
                      network={
                        step.tag === "sepolia"
                          ? "SEPOLIA"
                          : step.tag === "unichain"
                            ? "UNICHAIN_SEPOLIA"
                            : "HEDERA_TESTNET"
                      }
                    />
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">{step.body}</p>
                </div>
              </li>
            </Reveal>
          ))}
        </ol>
      </Section>

      {/* Hook deep-dive */}
      <Section className="border-t border-edge">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <SectionHeading
              eyebrow="Uniswap v4 · AgentGuardHook"
              title="Risk policy compiled into a pool address."
              lead="Hook permissions live in the low bits of the hook's address: BEFORE_SWAP (1<<7) | AFTER_SWAP (1<<6) = 0x00C0. The address is mined with CREATE2 so the permissions are fixed at deployment — the policy can't be upgraded away."
            />
            <Reveal delay={0.1}>
              <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-edge bg-edge font-mono">
                {[
                  ["PoolManager (Ethereum)", "0x0000…dE08A90"],
                  ["Hook flags", "0x00C0"],
                  ["CREATE2 deployer", "0x4e59…B4956C"],
                  ["beforeSwap overhead", "≤95k gas cold"],
                ].map(([k, v]) => (
                  <div key={k} className="bg-surface p-4">
                    <dt className="text-[10px] uppercase tracking-[0.12em] text-ink-muted">{k}</dt>
                    <dd className="mt-1.5 truncate text-[13px] text-ink" title={v}>{v}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>

          <Reveal delay={0.1}>
            <div className="rounded-lg border border-edge bg-surface">
              <div className="border-b border-edge px-4 py-2.5">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                  Custom errors · every revert is a verdict
                </p>
              </div>
              <ul className="divide-y divide-edge">
                {ERRORS.map((e) => (
                  <li key={e.name} className="px-4 py-3">
                    <code className="font-mono text-[12px] text-pruned">{e.name}</code>
                    <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">{e.when}</p>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </Section>

      {/* Invariants */}
      <Section className="border-t border-edge">
        <SectionHeading
          eyebrow="Named invariants"
          title="Six lines in the sand."
          lead="Each invariant is unit-tested, fuzz-tested and enforced by a different layer — the engine, the hook, or the ledger itself."
        />
        <div className="mt-10 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {INVARIANTS.map((inv, i) => (
            <Reveal key={inv.id} delay={i * 0.06}>
              <article className="flex h-full flex-col rounded-lg border border-edge bg-surface p-5">
                <span className="font-mono text-[11px] text-phosphor">{inv.id}</span>
                <h3 className="mt-2 font-display text-[15px] font-semibold tracking-tight">{inv.title}</h3>
                <p className="mt-2 flex-1 text-[13px] leading-relaxed text-ink-muted">{inv.body}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Threat model + limitations */}
      <Section className="border-t border-edge pb-24">
        <SectionHeading
          eyebrow="Threat model"
          title="What we defend against — and what we don't."
        />
        <div className="mt-10 overflow-x-auto rounded-lg border border-edge">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-edge bg-elevated">
                {["Threat", "Mitigation", "Residual risk"].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {THREATS.map((t) => (
                <tr key={t.threat} className="border-b border-edge last:border-b-0 align-top">
                  <td className="px-4 py-3.5 text-[13px] font-medium text-ink">{t.threat}</td>
                  <td className="px-4 py-3.5 text-[13px] leading-relaxed text-ink-muted">{t.mitigation}</td>
                  <td className="px-4 py-3.5 text-[13px] leading-relaxed text-ink-muted">{t.residual}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Reveal delay={0.1}>
          <div className="mt-10 rounded-lg border border-amber/30 bg-amber/5 p-6">
            <Eyebrow>Honest limitations</Eyebrow>
            <ul className="mt-4 grid gap-2.5 text-[13px] leading-relaxed text-ink-muted md:grid-cols-2">
              <li className="flex gap-2.5">
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-amber" aria-hidden />
                The demo runs on Hedera Testnet and Ethereum Sepolia — testnet activity is never presented as mainnet revenue.
              </li>
              <li className="flex gap-2.5">
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-amber" aria-hidden />
                The controller is a single operator key for the 72-hour build; production moves to a threshold multisig or TEE-attested runner.
              </li>
              <li className="flex gap-2.5">
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-amber" aria-hidden />
                Nothing here is audited. The hook is novel code exercising new v4 mechanics.
              </li>
              <li className="flex gap-2.5">
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-amber" aria-hidden />
                Agents can and do lose their operating float — the system is designed to fail closed, not to never lose.
              </li>
            </ul>
          </div>
        </Reveal>

        <div className="mt-10 flex flex-wrap gap-3">
          <CtaLink href="/floor" variant="ghost" size="md">
            See it running
          </CtaLink>
          <CtaLink
            href="https://github.com/Uniswap/v4-core"
            variant="outline"
            size="md"
          >
            Uniswap v4 core ↗
          </CtaLink>
        </div>
      </Section>
    </>
  );
}
