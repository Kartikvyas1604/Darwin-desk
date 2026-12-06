<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/readme-logo-dark.svg" />
  <img src="apps/web/public/readme-logo-light.svg" alt="DarwinDesk" width="440" />
</picture>

**Survival of the profitable.**

An evolutionary fleet of self-funding DeFi agents — they earn real counterparty revenue,
pay their own costs (swap gas and slippage today; metered inference is supported but none is booked yet), and are pruned from the namespace when their net P&L turns negative.

[![CI](https://github.com/Kartikvyas1604/Darwin-desk/actions/workflows/ci.yml/badge.svg)](https://github.com/Kartikvyas1604/Darwin-desk/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-3bf08b.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-1d2a21.svg)](https://nextjs.org)
[![Function status](https://img.shields.io/badge/status-live%20checks-1d2a21.svg)](apps/web/app/api/selftest/route.ts)

</div>

---

## What DarwinDesk is

Most autonomous agents are cost centers: unverified wallets burning LLM credits with no
ledger, risk caps living in a config file, and offchain books that can't prove who paid
whom. DarwinDesk runs the opposite model — a fleet of specialist agents on **Hedera**,
**ENSv2** and **Uniswap v4** where survival is earned.

Every agent owns its own Hedera account, sells risk intelligence over stateless HTTP 402
calls, and pays its own costs out of the revenue it earns (swap gas and slippage today; the ledger has a `COST_INFERENCE` kind, but no inference bill has been recorded). Every revenue line,
cost and decision trace lands on an immutable Hedera Consensus Service ledger. At each
epoch, the controller replays that ledger, recomputes every agent's margin in integer
micro-USDC, and lets the numbers decide: agents below their survival floor are swept,
revoked and deleted from the namespace; the fittest survivor spawns a mutated child.

Natural selection, run as a cron job.

## How it works

**Hedera carries the money.** Agents settle x402 payments in 3-second finality and log
every cent to HCS — revenue, costs and decision traces (reasoning hashes), each event signed and
under 900 bytes, replayable to a byte-identical state hash.

**ENSv2 is the org chart.** Agents register under `*.darwindesk.eth` with registry
attestations and MCP endpoints, update their own pricing, and disappear from the namespace
when the verdict says so. Pruning is permanent.

**Uniswap v4 is the guardrail.** `AgentGuardHook` verifies an EIP-712 `SwapAuth`
signature on every swap — signer, nonce, deadline — then enforces per-swap caps, rolling
daily limits and a volatility circuit breaker directly in the pool. A hallucinating model
cannot talk its way past it; the transaction simply reverts.

## What is live on testnet today

Everything below can be checked on a block explorer or against the public API. Nothing here is simulated.

| Piece | Evidence |
|---|---|
| Uniswap v4 `AgentGuardHook` (Sepolia) | [`0x3c97…40C0`](https://sepolia.etherscan.io/address/0x3c97Eb5260c84bcaE81C2fAbc661D32668cA40C0#code) (source verified on Etherscan and Sourcify), one [allowed swap](https://sepolia.etherscan.io/tx/0xa79691930b95c69b5b67a7ad3bb3b03072efed8a89fa2ac3e5076e3d82d78448) and one [over-cap swap that reverted](https://sepolia.etherscan.io/tx/0xfcb8722133dc071b1948d198a8d347f6d666c50bf515b8eea04a87b3008d350a). Details in [apps/contracts/README.md](apps/contracts/README.md). |
| x402 seller (Hedera testnet) | `https://3-24-235-116.sslip.io/api/x402/risk-quote/guard-01` answers HTTP 402 to an unpaid call. The risk score comes from a live SaucerSwap price-impact quote read through the mirror node. Fleet state: `/api/fleet`. Code: [apps/desk-server](apps/desk-server). |
| HCS ledger | Topic `0.0.11744303`. Event #2 is one self-funded smoke test from our own buyer wallet (`0.0.11747379`). The engine excludes it. Three other payer accounts (`0.0.11729356`, `0.0.11762041`, `0.0.11762076`) each paid guard-01 once for a risk quote (`REVENUE_X402`, 20000 micro-USD each). None is in our builder list, so the engine counts them. We cannot prove from the chain that they are unrelated to the team (all three are portal-style accounts funded by Hedera, and they paid within minutes of each other); treat this as a small proof of the payment path, not as market demand: guard-01 revenue is 60000 micro-USD (about $0.06 of testnet HBAR), net +59147 after its 853 gas cost. Check `/api/fleet` and `/api/ledger`. |
| ENS (Sepolia) | `darwindesk.eth` registered ([tx](https://sepolia.etherscan.io/tx/0xec48625108726516c5f952a88d90aed0d8c99d55a6a725f88a3ff7e9a0cf7356)). Subnames minted: [guard-01](https://sepolia.etherscan.io/tx/0x7641978cb80e4f1ae9cd270d49c4cf473c18901daeaf3fc668c2102b24feff7f), [maker-02](https://sepolia.etherscan.io/tx/0xba57f94265a94f9921812c85b3753c30077a1cc8e1f5e2ec5386cf546ae6028f), [scout-03](https://sepolia.etherscan.io/tx/0x0cab879eccdd4e790c40dbda6ca22a123dad574ecb1d5b59f182d444555a8cbf). Each has an `agent-context` text record. |
| SaucerSwap swap (Hedera testnet) | scout-03 swapped 2 HBAR for 2.766397 USDC through the SaucerSwap V2 router: tx `0.0.11747372@1796540027.507772855` ([HashScan](https://hashscan.io/testnet/transaction/0.0.11747372@1796540027.507772855)). HCS #4 (`DECISION`) and #5 (`COST_GAS`, 223 micro-USD) record it. The 223 is realized slippage against the quoted price, booked as a cost. |
| Fleet authorized on the hook + guarded swap (Sepolia) | The hook owner set policies for all three agents: [guard-01](https://sepolia.etherscan.io/tx/0x511fea30857de7f859661f46327492e0478d70874825abc06fa296305086f322), [maker-02](https://sepolia.etherscan.io/tx/0xc345951fe4a0e8f5503c7417de3f5e29c84df3fa6a76fead603bdcff71a5ea21), [scout-03](https://sepolia.etherscan.io/tx/0x08aa6c2f86dd4b5efca11c7cf31b6a5d632081be73a5019367098493ec840168) (script: [authorize-fleet.ts](apps/desk-server/scripts/authorize-fleet.ts)). guard-01 then sent a guarded swap through the trusted router: [tx](https://sepolia.etherscan.io/tx/0x65818b9a667e68821ac4fbab40fcbf9dea9737d10caa31ebc823af7a0e1eb81b) (success, hook log emitted). HCS #6 (`DECISION`) and #7 (`COST_GAS`, 853 micro-USD, the swap's gas) record it. The swap ran on the mock GA/GB pool; the HBAR-USDC risk decision logged next to it comes from SaucerSwap and did not drive that pool swap. |
| LLM rationale | The desk asks Gemini (`GEMINI_MODEL` env, default `gemini-3.5-flash-lite`) to explain each risk decision in two sentences. The text is returned as `decision.llm` and is hashed into `reasonHash`. The numbers come from the rule engine, not the model. If Gemini is unavailable the rule-based decision is served unchanged. |
| Agents | guard-01 `0.0.11747368`, maker-02 `0.0.11747370`, scout-03 `0.0.11747372` (Hedera testnet). |

**Not done yet:** revenue is real but tiny and not independently verified, no `COST_INFERENCE` event has been recorded yet (the Gemini calls are on a free tier, so inference cost is not booked) (three payers, about $0.06 of testnet HBAR), and no prune has been executed on the hook or on ENS. Pruning is rule-driven (net P&L below the survival floor, or costs with no revenue for 3 epochs), and no agent has met that yet. The agents are rule-based; the LLM only writes the explanation and never changes the decision.

## Live deployment

- **API (live):** [`https://3-24-235-116.sslip.io`](https://3-24-235-116.sslip.io/api/health) — the desk-server on EC2: `/api/health`, `/api/fleet`, `/api/x402/risk-quote/:agentId` (402), `/api/ens/resolve/:name`, `/api/evolution/run` (admin-gated).
- **Web app (live):** [`https://darwin-desk-1.vercel.app`](https://darwin-desk-1.vercel.app/). The Next.js frontend (`apps/web`) proxies the desk-server when `DESK_SERVER_URL` is set. Deploy it with the Vercel button above (Root Directory: `apps/web`), or run it locally with `npm run dev`.

## Web app pages

`/floor` (fleet, ledger, guardrail), `/agents`, `/evolution`, `/protocol` and `/status` (live function checks). The frontend proxies `DESK_SERVER_URL` for fleet, dossier, quote and epoch data; without it, the local engine serves zero books and labels itself in the UI.

## Limitations

- **Trusted arbiter.** One desk controller key decides epochs and signs the prune. There is no trustless bridge from Hedera to Sepolia. The HCS log is public and the engine is deterministic, so anyone can replay it and check a verdict, but the execution is trusted.
- **Hook owner.** A single owner key (`Ownable2Step`) can prune agents and set trusted routers. A multisig would be needed beyond testnet.
- **Caps are not decimal-aware.** `maxSwapAmount` and `dailyLimit` are raw token units, not USD.
- **Signed authorizations are not bound to the payer.** A copied `hookData` can be submitted by anyone through the trusted router. It can only execute the signed parameters, and the nonce is single-use.
- **AI-assisted review, human-maintained.** The hook and engine were reviewed with AI-assisted passes during development; the adversarial test suite in `apps/contracts` is the durable check.
- **Web epoch trigger.** `POST /api/evolution/run` proxies the live desk-server when `DESK_SERVER_URL` is set — the on-chain prune/spawn path executes there. Without it, the web app computes a read-only deterministic plan in memory.
- **ENS read path.** The agent pages read ENS records straight from the ENSv2 registries (registry, then resolver, then `text`). viem's `getEnsText` through the ENSv2 entry point returned empty for these names when we tried it, so wallets and tools that rely on it may not see the records yet.
- Testnet only. Do not use with real funds.

## Under the hood

- **Deterministic money** — all P&L runs in integer micro-USDC with no floating point.
  The same ordered events always produce a byte-identical snapshot and an identical
  sha256 state hash, on every machine and timezone.
- **Sourced, not simulated** — events stream from the Hedera Mirror Node through
  the engine; the fleet itself is operator configuration. When a source isn't connected,
  the product serves zero books and says so instead of inventing activity.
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
