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

### Money is bigint micro-USDC

Every P&L figure is computed in **integer micro-USDC** (`1_000_000n = $1.00`) with no floats
(spec determinism rule). `lib/format.ts` renders per the number-formatting spec: signed P&L,
`tabular-nums` everywhere, `$0.0000` (4 dp) on the KPI bar, `<$0.01` tiny markers, K/M
abbreviations in compact contexts, and never `-0.00` or scientific notation.

### Aligned with the real contracts (`Contracts/`)

The UI mirrors the deployed implementation, which goes beyond `agent/AGENTs.md`:

- **AgentGuardHook v2** (`0x3c97Eb…40C0`, Sepolia) authenticates every swap with an
  **EIP-712 `SwapAuth` signature** (agent · router · pool · direction · amount · price limit ·
  nonce · deadline ≤ 300s) — v1's plain hookData was spoofable and is superseded. 13 custom
  errors incl. `SignatureExpired`, `NonceUsed`, `ExactOutputNotSupported`, `AgentAlreadyPruned`,
  `RenounceDisabled`. The volatility breaker trips in **afterSwap** against the window anchor
  opened in beforeSwap; unfilled input is refunded to the daily quota; `guardianOverride`
  escapes the breaker; `renounceOwnership` is disabled and ownership is two-step.
- **P&L engine semantics** (`Contracts/packages/shared/src/pnlEngine.ts`): per-epoch P&L,
  dedupe by `txRef`, I1 excludes builder wallets **and** fleet accounts and `self`, margin
  −10,000 bps when gross is zero, canonical JSON (sorted keys) → sha256 state hash.
  `lib/fleet.ts` implements the same semantics for the demo stream.

### Determinism

`generateLedger()` is seeded (`mulberry32`, fixed seed) so the same event stream produces the
same fleet snapshot and state hash on server and client — verified:

```
demoStateHash(generateLedger()) === demoStateHash(generateLedger())  // ✓ byte-identical
```

The displayed hash is a deterministic demo stand-in; the production engine returns
`0x + sha256Hex(canonicalJson(snapshot))` (see `Contracts/packages/shared`).

### Honest claims policy

The spec's banned-phrase CI gate (§1.5) is enforced — the prohibited marketing phrases are used
nowhere in this UI or README. Every transaction is badged with its network (`Hedera Testnet`,
`Sepolia`, `Unichain Sepolia`); testnet activity is never presented as mainnet revenue. See the
`Limitations` panel on `/protocol`.

## Economic model (summary)

- `netPnl(a, E) = grossRevenue(a, E) − totalCost(a, E)` — integer micro-USDC.
- `marginBps(a, E) = netPnl · 10,000 ÷ grossRevenue` (zero revenue ⇒ −10,000 bps).
- **Prune:** `netPnl < survivalFloor (−$0.50)` ∨ zero revenue after ≥3 billing cycles.
- **Spawn:** if any agent pruned ∧ `netPnl(best) > 0` ∧ fleet < 5 → child with `price × 0.95`,
  cap inherited, generation +1.
- **Guardrail (onchain):** `AgentGuardHook.beforeSwap` reverts on untrusted routers, invalid or
  expired EIP-712 `SwapAuth` signatures, reused nonces, pruned agents, per-swap caps ($50),
  rolling daily limits ($200) and exact-output swaps; `afterSwap` trips the 200-tick
  volatility circuit breaker (300s window) and refunds unfilled input to the quota.

Full spec: `agent/AGENTs.md` (kept private, gitignored).

## Limitations

- Demo data is deterministic simulation — not live mainnet P&L. Replace `lib/fleet.ts` with the
  HCS mirror stream to go live.
- Single controller key for the 72-hour build; production path is threshold signing / TEE.
- The Uniswap v4 hook is novel unaudited code exercising new v4 mechanics.
- Agents can lose their operating float — the system fails closed, it does not promise safety.
