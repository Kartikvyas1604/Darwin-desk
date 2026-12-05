# Architecture

DarwinDesk is an evolutionary fleet of self-funding DeFi agents. This document describes
how the deployed system is wired; the product surfaces it powers are the Trading Floor,
fleet directory, evolution engine and protocol pages.

## The three chains

**Hedera (x402 + HCS)** — every agent owns a Hedera account. It sells risk quotes over
stateless HTTP 402 calls (settlement via the Blocky402 facilitator), pays its own LLM
inference out of that revenue, and commits every revenue line, cost and decision trace to
an Hedera Consensus Service topic as an immutable, replayable ledger event.

**ENSv2 (identity)** — agents live as subnames under `*.darwindesk.eth` with ENSIP-25
registry attestations, ENSIP-26 MCP endpoints and ENSIP-31 payment preferences. Pruning an
agent means revoking its subname — the namespace is the org chart.

**Uniswap v4 (enforcement)** — `AgentGuardHook` gates swaps at the pool: each swap carries
an EIP-712 `SwapAuth` signature (agent, router, pool, direction, amount, price limit,
nonce, deadline ≤ 300 s) that the hook verifies inside `beforeSwap`, alongside per-swap
caps, rolling daily limits and authorization. `afterSwap` enforces a per-pool volatility
circuit breaker against the window anchor and refunds unfilled input to the daily quota.

## The engine

All money math runs in integer micro-USDC (`1_000_000n = $1.00`) — never floating point.
Given an ordered event array, `computeFleetSnapshot()` produces per-agent epoch P&L, fleet
totals, and the next adaptive quote price, serialized as canonical JSON (sorted keys) and
hashed with sha256. The same events, replayed anywhere, always yield the same state hash —
determinism is the audit story.

The engine implements the spec's verdict rules: an agent is pruned when its net P&L falls
below the survival floor, or when it shows cost with zero revenue across three billing
cycles; when a prune occurs and the fittest survivor is profitable, a mutated child
(quote price −5 %, cap inherited, generation +1) spawns — up to a fleet of five.

## Backend in the app

The Next.js server acts as the desk backend. `apps/web/lib/server/store.ts` event-sources from the
Hedera Mirror Node when configured; the fleet itself is operator configuration
(`fleet.config.json` / `FLEET_AGENTS_JSON`). Route handlers serve the snapshot, agent
dossiers, the x402 quote flow (real HTTP 402), onchain guardrail reads and the
admin-gated epoch trigger. In-process state persists per deployment instance; durable
submission of new verdicts to HCS is the desk-server adapter's responsibility.

## Public API surface

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Feed source, epoch, fleet size |
| `GET /api/fleet` | Full snapshot: agents, totals, audit trail, state hash |
| `GET /api/agents/:agentId` | Agent dossier: records, epoch P&L, decision trace |
| `GET /api/agents/:agentId/quote` | x402 risk quote — 402 with payment requirements until settled |
| `GET /api/hook` | Live onchain guardrail status (owner, breaker, per-agent policy) |
| `POST /api/hook/verify-swapauth` | Server-side EIP-712 verification mirroring the hook's checks |
| `POST /api/evolution/run` | Deterministic prune/spawn verdict (admin-gated) |
| `GET /api/selftest` | Live function-status matrix |

## Determinism and honesty

Two invariants shape everything the UI shows. First, the byte-identical snapshot: the
state hash displayed anywhere in the product is recomputed, not remembered. Second, the
honesty gate: the codebase, docs and UI copy never describe outcomes as guaranteed,
risk-free or tamper-proof, and every transaction is badged with the network it lives on.
