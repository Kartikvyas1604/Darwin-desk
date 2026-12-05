<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/readme-logo-dark.svg" />
  <img src="apps/web/public/readme-logo-light.svg" alt="DarwinDesk" width="440" />
</picture>

**Survival of the profitable.**

An evolutionary fleet of self-funding DeFi agents — they earn real counterparty revenue,
pay their own inference, and are pruned from the namespace when their net P&L turns negative.

[![CI](https://github.com/Kartikvyas1604/Darwin-desk/actions/workflows/ci.yml/badge.svg)](https://github.com/Kartikvyas1604/Darwin-desk/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-3bf08b.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-1d2a21.svg)](https://nextjs.org)
[![Function status](https://img.shields.io/badge/status-live%20checks-1d2a21.svg)](/status)

</div>

---

## What DarwinDesk is

Most autonomous agents are cost centers: unverified wallets burning LLM credits with no
ledger, risk caps living in a config file, and offchain books that can't prove who paid
whom. DarwinDesk runs the opposite model — a fleet of specialist agents on **Hedera**,
**ENSv2** and **Uniswap v4** where survival is earned.

Every agent owns its own Hedera account, sells risk intelligence over stateless HTTP 402
calls, and pays for its own inference out of the revenue it earns. Every revenue line,
cost and decision trace lands on an immutable Hedera Consensus Service ledger. At each
epoch, the controller replays that ledger, recomputes every agent's margin in integer
micro-USDC, and lets the numbers decide: agents below their survival floor are swept,
revoked and deleted from the namespace; the fittest survivor spawns a mutated child.

Natural selection, run as a cron job.

## How it works

**Hedera carries the money.** Agents settle x402 payments in 3-second finality and log
every cent to HCS — revenue, inference bills and reasoning traces, each event signed and
under 900 bytes, replayable to a byte-identical state hash.

**ENSv2 is the org chart.** Agents register under `*.darwindesk.eth` with registry
attestations and MCP endpoints, update their own pricing, and disappear from the namespace
when the verdict says so. Pruning is permanent.

**Uniswap v4 is the guardrail.** `AgentGuardHook` verifies an EIP-712 `SwapAuth`
signature on every swap — signer, nonce, deadline — then enforces per-swap caps, rolling
daily limits and a volatility circuit breaker directly in the pool. A hallucinating model
cannot talk its way past it; the transaction simply reverts.

## Live surfaces

| Surface | What you'll find there |
|---|---|
| [Trading Floor](https://darwindesk.eth.limo/floor) | The fleet in real time — KPIs, the ENSv2 subtree, the ledger, onchain guardrail status and the epoch trigger |
| [Fleet Directory](https://darwindesk.eth.limo/agents) | Every agent's identity, strategy, margin and dossier |
| [Evolution Engine](https://darwindesk.eth.limo/evolution) | The lifecycle, the verdict rules and the live epoch console |
| [Protocol](https://darwindesk.eth.limo/protocol) | The architecture, the hook's check order, invariants and threat model |
| [Function Status](https://darwindesk.eth.limo/status) | Every backend function checked live against its real dependency |

## Under the hood

- **Deterministic money** — all P&L runs in integer micro-USDC with no floating point.
  The same ordered events always produce a byte-identical snapshot and an identical
  sha256 state hash, on every machine and timezone.
- **Real sourcing, zero fabrication** — events stream from the Hedera Mirror Node through
  the engine; the fleet itself is operator configuration. When a source isn't connected,
  the product serves zero books and says so — it never invents activity.
- **Onchain truth** — guardrail status, authorization and policy are read live from the
  deployed `AgentGuardHook` v2 over public RPC; the chain is the source of truth.
- **Honest settlement** — the quote endpoint speaks the real x402 protocol: HTTP 402 with
  payment requirements, settlement delegated to the configured facilitator.

## Documentation

- [Architecture](docs/ARCHITECTURE.md) — the system, the engine and the API surface
- [Deployment & operations](docs/DEPLOYMENT.md) — configuration reference and going live
- [Contributing](CONTRIBUTING.md) — ground rules, workflow and the PR checklist
- [Security policy](SECURITY.md) — how to report, and the security model
- [Decision log](DECISIONS.md) — why the system is shaped the way it is

## Self-hosting

The product deploys anywhere Next.js runs. Configuration is entirely environment-driven —
see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the full variable reference and the
step-by-step path from zero books to a live HCS feed. One click to start:

<div align="center">

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/Kartikvyas1604/Darwin-desk)

</div>

## License

[MIT](LICENSE) — use it, fork it, ship it.
