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

const ERRORS: { name: string; when: string; group: string }[] = [
  { name: "UntrustedRouter(router)", when: "sender not in trustedRouters — invariant I6", group: "Access" },
  { name: "InvalidSignature()", when: "SwapAuth EIP-712 signature fails to recover the agent", group: "Auth" },
  { name: "SignatureExpired(deadline)", when: "block.timestamp is past the signed deadline", group: "Auth" },
  { name: "DeadlineTooFar()", when: "deadline is more than 300s ahead — caps leaked-auth lifetime", group: "Auth" },
  { name: "NonceUsed(agent, nonce)", when: "signature replay attempt — nonces are burned once", group: "Auth" },
  { name: "AgentNotAuthorized(agent)", when: "never-registered agent attempts a swap", group: "Access" },
  { name: "AgentAlreadyPruned(agent)", when: "owner tries to re-authorize a pruned agent — I3 is absolute", group: "Access" },
  { name: "AgentCapExceeded(agent, requested, max)", when: "single swap notional > per-swap cap — I2", group: "Caps" },
  { name: "DailyLimitExceeded(agent, projected, limit)", when: "rolling 24h spend would exceed the daily limit — I2", group: "Caps" },
  { name: "ExactOutputNotSupported()", when: "exact-output swaps rejected — cap must apply to the input token", group: "Caps" },
  { name: "VolatilityCircuitBreakerActive(delta, max)", when: "afterSwap: tick moved beyond the anchor window", group: "Breaker" },
  { name: "InvalidBreakerParams()", when: "breaker bounds violated: 1 ≤ ticks ≤ 10,000 · window ≤ 1 day", group: "Breaker" },
  { name: "RenounceDisabled()", when: "renouncing ownership would make pruning impossible forever", group: "Admin" },
  { name: "InvalidAgent()", when: "owner tries to set a policy for the zero address", group: "Admin" },
];

const ENFORCEMENT_FLOW = [
  { phase: "beforeSwap", steps: ["trusted router?", "exact-input only", "EIP-712 SwapAuth + nonce", "authorized ∧ not pruned", "per-swap cap", "rolling daily limit", "open breaker window"] },
  { phase: "afterSwap", steps: ["breaker vs. anchor (guardianOverride exempt)", "refund unfilled input to daily quota"] },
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
              eyebrow="Uniswap v4 · AgentGuardHook v2"
              title="Risk policy compiled into a pool address."
              lead="Hook permissions live in the low bits of the hook's address: BEFORE_SWAP (1<<7) | AFTER_SWAP (1<<6) = 0x00C0, mined with CREATE2 so they're fixed at deployment. v2 authenticates every swap with an EIP-712 SwapAuth signature — v1 trusted plain hookData, which its audit found spoofable, so v1 is retired."
            />
            <Reveal delay={0.1}>
              <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-edge bg-edge font-mono">
                {[
                  ["AgentGuardHook v2 (Sepolia)", "0x3c97…40C0"],
                  ["PoolManager (Sepolia)", "0xE03A…3543"],
                  ["Hook flags", "0x00C0"],
                  ["CREATE2 deployer", "0x4e59…B4956C"],
                ].map(([k, v]) => (
                  <div key={k} className="bg-surface p-4">
                    <dt className="text-[10px] uppercase tracking-[0.12em] text-ink-muted">{k}</dt>
                    <dd className="mt-1.5 truncate text-[13px] text-ink" title={v}>{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[10px] text-ink-muted">
                <NetworkBadge network="SEPOLIA" />
                <a
                  href="https://sepolia.etherscan.io/address/0x3c97Eb5260c84bcaE81C2fAbc661D32668cA40C0"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-edge-strong underline-offset-4 transition-colors duration-100 hover:text-phosphor"
                >
                  verify v2 on Etherscan ↗
                </a>
                <span>·</span>
                <span title="v1 0xaf00B3f764BadAF3DB85F3A7CEc553fB5C29C0c0 — unauthenticated hookData, do not use">
                  v1 superseded
                </span>
              </p>
            </Reveal>

            <Reveal delay={0.15}>
              <div className="mt-8 space-y-3">
                {ENFORCEMENT_FLOW.map((phase) => (
                  <div key={phase.phase} className="rounded-lg border border-edge bg-surface p-4">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-phosphor">
                      {phase.phase}
                    </p>
                    <ol className="mt-2.5 flex flex-wrap gap-1.5">
                      {phase.steps.map((step, i) => (
                        <li
                          key={step}
                          className="flex items-center gap-1.5 rounded-full border border-edge px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-muted"
                        >
                          <span className="text-phosphor/70">{i + 1}</span>
                          {step}
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.1}>
            <div className="rounded-lg border border-edge bg-surface">
              <div className="border-b border-edge px-4 py-2.5">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                  Custom errors · every revert is a verdict · 14 total
                </p>
              </div>
              <ul className="max-h-[640px] divide-y divide-edge overflow-y-auto">
                {ERRORS.map((e) => (
                  <li key={e.name} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <code className="font-mono text-[12px] text-pruned">{e.name}</code>
                      <span className="shrink-0 rounded-full border border-edge px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-muted">
                        {e.group}
                      </span>
                    </div>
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
