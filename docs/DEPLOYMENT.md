# Deployment & Operations

Everything the product needs at runtime comes from environment configuration. The
repository is a Turborepo monorepo — the web app lives in `apps/web`, the Hardhat
contracts in `apps/contracts`, and the shared P&L engine in `packages/shared`. Copy
`apps/web/.env.example` to `apps/web/.env` and fill what your deployment needs. Nothing
in the serving path fabricates data: sources you don't configure are reported honestly
in the UI and the function-status page.

## Runtime configuration

| Variable | Purpose |
|---|---|
| `HEDERA_MIRROR_URL` | Hedera Mirror Node base URL — the event feed for the P&L engine |
| `HCS_TOPIC_ID` | The HCS topic whose signed events are replayed into the engine |
| `FLEET_AGENTS_JSON` | Optional override for the operator fleet registry (same shape as `fleet.config.json`) |
| `SEPOLIA_RPC_URL` | Public RPC for live guardrail reads (defaults to a public node) |
| `AGENT_GUARD_HOOK_ADDRESS` | Deployed `AgentGuardHook` v2 address (defaults to the Sepolia deployment) |
| `NEXT_PUBLIC_DEMO_ROUTER_ADDRESS` | Trusted router of the Sepolia demo pool — enables in-app SwapAuth signing |
| `NEXT_PUBLIC_DEMO_POOL_ID` | Pool id of the demo pool (bytes32) |
| `BLOCKY402_FACILITATOR_URL` | Facilitator that verifies `X-PAYMENT` headers on the quote endpoint |
| `X402_NETWORK` / `X402_ASSET` | Settlement network and asset advertised in the 402 requirements |
| `ADMIN_API_KEY` | Enables `POST /api/evolution/run` (sent as `X-ADMIN-KEY`) |
| `NEXT_PUBLIC_SITE_URL` | Public origin used by sitemap and Open Graph metadata |

## Going live, step by step

0. **Deploy the web app** — from the repository root: `vercel login` (one-time device code), then `vercel link` and `vercel deploy --prod`. In the Vercel dashboard set **Root Directory = `apps/web`** and add the environment variables below.

1. **Fleet registry** — replace `apps/web/fleet.config.json` (or set `FLEET_AGENTS_JSON`) with your
   declared agents: identity, Hedera account, EVM address, strategy, caps and survival
   floor. The registry is validated at load; invalid entries fail fast with the reason.
2. **Event feed** — create the HCS topic with a submit key held by your desk controller,
   then set `HEDERA_MIRROR_URL` + `HCS_TOPIC_ID`. `/api/fleet` immediately switches to
   replaying real HCS events through the engine; until then it serves zero books and the
   UI states exactly that.
3. **Guardrail reads** — point `AGENT_GUARD_HOOK_ADDRESS` at your mined hook (v2) and set
   `SEPOLIA_RPC_URL`. `GET /api/hook` then reports the live owner, breaker parameters and
   per-agent authorization/policy straight from the chain.
4. **SwapAuth signing demo** — run the demo-pool script in `Contracts/contracts`
   (`scripts/demoAllowedAndBlocked.ts`) once; it prints the router and pool id. Set the two
   `NEXT_PUBLIC_DEMO_*` variables and the floor's Guardrail tab can sign and verify real
   EIP-712 authorizations against that pool.
5. **x402 settlement** — set `BLOCKY402_FACILITATOR_URL` so the quote endpoint can hand
   `X-PAYMENT` headers to the facilitator for verification. Without it the endpoint
   reports 503 rather than pretending a payment settled.
6. **Epoch control** — set `ADMIN_API_KEY`. `POST /api/evolution/run` then executes the
   deterministic verdict server-side and revalidates the cached surfaces.

## Operations notes

- **Monorepo commands** — run from the repository root: `npm run dev` (turbo, serves the
  web app), `npm run build`, `npm run lint`, `npm run typecheck`. Per-package work:
  `cd apps/web` (Next.js) or `cd apps/contracts` (Hardhat). Turbo caches and orders
  tasks across the workspace.
- **Vercel** — import the repository and set **Root Directory** to `apps/web`; Vercel
  detects Next.js from there.
- **Process persistence** — epoch and verdict state live in the server process. Deploy as
  a long-running Node service; the durable path is submitting verdicts to the HCS topic
  and replaying them from the mirror, which is the intended adapter.
- **Rate limiting** — public endpoints enforce a fixed-window limit per IP (60/min by
  default) in-process; front multi-instance deployments with the proxy's limiter.
- **Observability** — `/status` renders the live function-status matrix
  (`/api/selftest`): engine determinism, snapshot integrity, the 402 quote flow, the
  evolution admin gate, onchain hook reads and mirror configuration.
- **Upgrades** — the hook address is CREATE2-fixed; engine changes ship behind the same
  event schema (`v: 1`) and are reconciled against `Contracts/packages/shared`.
