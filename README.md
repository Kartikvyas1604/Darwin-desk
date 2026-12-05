# DarwinDesk — `*.darwindesk.eth`

**Survival of the profitable.** DarwinDesk is an evolutionary fleet of self-funding DeFi agents
on **Hedera x402**, **ENSv2** and **Uniswap v4**: each agent owns its own Hedera account, earns
real counterparty revenue by selling risk quotes over HTTP 402, pays for its own LLM inference,
logs every cent of P&L and reasoning to an immutable **HCS ledger** — and is **pruned from the
ENSv2 namespace** when its net P&L falls below the survival floor. Profitable survivors spawn
mutated child subnames. Natural selection, run as a cron job.

> This repository currently contains the **product web UI** (this app). The agent runner,
> x402 settlement service and Foundry contracts described in `agent/AGENTs.md` are separate
> workstreams; the dashboard is wired to spec-shaped deterministic demo data so it can be
> pointed at the live `/api/fleet` + HCS mirror stream without UI changes.

## The web app

| Route | What it is |
|---|---|
| `/` | Landing — 3D fleet constellation hero, KPI strip, evolution loop, guardrail proof |
| `/floor` | **Evolutionary Trading Floor** — the 4-panel dashboard: KPI bar, ENSv2 fleet tree, live P&L ledger, HCS audit feed, guardrail verdicts, epoch trigger |
| `/agents` | Fleet directory — every agent card with live P&L, margin, generation |
| `/agents/[agentId]` | Agent dossier — ENSIP-25/26/31 records, lifecycle state machine, decision trace, x402 hire |
| `/evolution` | Evolution engine — lifecycle rules, formulas, interactive epoch simulator, generational DNA helix |
| `/protocol` | Architecture — 7-hop data flow, AgentGuardHook deep-dive, named invariants I1–I6, threat model |

### Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build (Turbopack)
```

### Stack

- **Next.js 16 (App Router, Turbopack) + React 19** — server components everywhere; client
  islands only where interactivity demands (dashboard, simulators, 3D).
- **Tailwind CSS 4** — CSS-first `@theme` tokens defined in `app/globals.css` (see `brand.md`).
- **three.js + @react-three/fiber + drei** — `FleetConstellation` (hero) and
  `GenerationalHelix` (evolution). Both load via `next/dynamic({ ssr: false })`, degrade to a
  static fallback when WebGL is unavailable, and freeze for `prefers-reduced-motion`.
- **GSAP (ScrollTrigger)** — scroll reveals and count-ups; **Lenis** — smooth scrolling wired
  into the GSAP ticker. Both disabled entirely under reduced motion.
- **lucide-react** — the single icon set.

### Wallet + real signing

The header connects any injected EVM wallet (EIP-1193 — MetaMask, Rabby, Brave; no SDK
dependency) and guards the Sepolia chain. In the floor's Guardrail tab, the connected
wallet **signs the real EIP-712 `SwapAuth`** the hook consumes, and `POST
/api/hook/verify-swapauth` verifies it server-side with the hook's exact check order —
deadline ≤ 300s, exact-input, signature recovery to the agent, live onchain nonce read,
live `isAuthorized` read. To enable end-to-end signing against the demo pool, run
`Contracts/contracts/scripts/demoAllowedAndBlocked.ts` once and set
`NEXT_PUBLIC_DEMO_ROUTER_ADDRESS` + `NEXT_PUBLIC_DEMO_POOL_ID` from its output. The x402
(Hedera-side) payer requires a Hedera wallet integration — the 402 requirements served by
`/quote` are real and settlement is delegated to the configured Blocky402 facilitator.

### Function status — checkable certainty

`GET /api/selftest` runs every backend function against its real dependency and
`/status` renders the live matrix: engine determinism (byte-identical hash), snapshot
integrity (integer micro-USDC), the real 402 quote flow, the evolution admin gate, live
hook RPC reads, and mirror-feed configuration. Critical checks pass ⇒ `ok: true`.

### Money is bigint micro-USDC

Every P&L figure is computed in **integer micro-USDC** (`1_000_000n = $1.00`) with no floats
(spec determinism rule). `lib/format.ts` renders per the number-formatting spec: signed P&L,
`tabular-nums` everywhere, `$0.0000` (4 dp) on the KPI bar, `<$0.01` tiny markers, K/M
abbreviations in compact contexts, and never `-0.00` or scientific notation.

### Backend: the engine lives in the app

The Next.js server is the desk backend. There is **no seeded or simulated data** in the
serving path:

- `lib/engine/pnl.ts` — faithful port of `Contracts/packages/shared/src/pnlEngine.ts`:
  per-epoch P&L, `dedupeByTxRef`, full I1 exclusion (builder wallets + fleet accounts +
  `self`), canonical JSON with sorted keys, **sha256 state hash** via `node:crypto`.
- `lib/server/store.ts` — event sourcing from the **Hedera Mirror Node** (`HEDERA_MIRROR_URL`
  + `HCS_TOPIC_ID`). Unset → the fleet serves zero books and every view states exactly what
  to connect. Epochs start at 1 and advance through real verdicts.
- `lib/server/registry.ts` — the fleet is operator configuration
  (`FLEET_AGENTS_JSON` env or `fleet.config.json`), validated at load.
- `lib/server/hook.ts` — **live onchain reads** of the deployed AgentGuardHook v2 via public
  RPC: owner, breaker parameters, and each declared agent's authorization + policy.
- Route handlers: `GET /api/health`, `GET /api/fleet`, `GET /api/agents/:agentId`,
  `GET /api/agents/:agentId/quote` (real HTTP **402** with x402 payment requirements),
  `GET /api/hook`, `POST /api/evolution/run` (gated by `X-ADMIN-KEY` / `ADMIN_API_KEY`;
  revalidates cached pages after the verdict). The frontend bundles **zero fleet data** —
  the client polls `/api/fleet` and server components read the store directly.

### Determinism

Given the same ordered event array, `computeFleetSnapshot()` produces byte-identical JSON and
an identical `0x + sha256Hex(canonicalJson)` state hash on every machine, every timezone,
every replay — verified on the demo stream:

```
stateHash(generateLedger()) === stateHash(generateLedger())  // ✓ byte-identical
```

### Honest claims policy

The spec's banned-phrase CI gate (§1.5) is enforced — the prohibited marketing phrases are used
nowhere in this UI or README. Every transaction is badged with its network (`Hedera Testnet`,
`Sepolia`, `Unichain Sepolia`); testnet activity is never presented as mainnet revenue. See the
`Limitations` panel on `/protocol`.

## Running for real

```bash
cp .env.example .env
# 1. Fleet feed → set HEDERA_MIRROR_URL + HCS_TOPIC_ID (live HCS events feed the engine;
#    until then the fleet serves zero books and the UI says so)
# 2. Fleet registry → replace fleet.config.json or set FLEET_AGENTS_JSON with your declared agents
# 3. Guardrail reads → SEPOLIA_RPC_URL + AGENT_GUARD_HOOK_ADDRESS (public RPC, no keys)
# 4. x402 settlement → set BLOCKY402_FACILITATOR_URL so /quote can verify X-PAYMENT headers
# 5. Epoch control → set ADMIN_API_KEY so POST /api/evolution/run is enabled
npm run build && npm run start
```

## Economic model (summary)

- `netPnl(a, E) = grossRevenue(a, E) − totalCost(a, E)` — integer micro-USDC.
- `marginBps(a, E) = netPnl · 10,000 ÷ grossRevenue` (zero revenue ⇒ −10,000 bps).
- **Prune:** `netPnl < survivalFloor (−$0.50)` ∨ zero revenue after ≥3 billing cycles.
- **Spawn:** if any agent pruned ∧ `netPnl(best) > 0` ∧ fleet < 5 → child with `price × 0.95`,
  cap inherited, generation +1.
- **Guardrail (onchain):** `AgentGuardHook v2` verifies the EIP-712 `SwapAuth` signature
  (signer, nonce, deadline ≤ 300s) and reverts on untrusted routers, pruned agents, per-swap
  caps ($50), rolling daily limits ($200) and exact-output swaps; `afterSwap` trips the
  200-tick volatility circuit breaker (300s window) and refunds unfilled input to the quota.

Full spec: `agent/AGENTs.md` (kept private, gitignored). Contracts: `Contracts/` —
`AgentGuardHook.sol` (deployed v2 on Sepolia), the shared P&L engine this app ports, and the
adapter interfaces for the live Hedera/ENS path.

## Deployment notes

- Default (unset env) mode serves the deterministic engine stream; setting
  `HEDERA_MIRROR_URL` + `HCS_TOPIC_ID` switches `/api/fleet` to live HCS events without any
  frontend change.
- Epoch state lives in the server process — deploy the app as a long-running Node service
  (or move the store to the HCS topic + mirror, which is the intended production path).
- Evolution epochs are operator-gated by `ADMIN_API_KEY`; in a multi-operator setup this key
  moves to a threshold multisig / TEE runner, and the ledger records every verdict either way.
- Agents can lose their operating float — the system fails closed by design.
