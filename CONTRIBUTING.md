# Contributing to DarwinDesk

Thanks for helping build the desk. This document covers how to work in the repo;
environment setup and deployment details live in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Ground rules

- The repo runs on **deterministic, integer-only money math** (micro-USDC `bigint`).
  Never introduce floating point into P&L, margin, pricing or evolution logic.
- The canonical engine semantics live in `Contracts/packages/shared/src/pnlEngine.ts`;
  the web backend's `lib/engine/pnl.ts` mirrors them. If you change one, reconcile both
  and record why in `DECISIONS.md`.
- Honest-claims gate: never describe outputs with phrases like "guaranteed profit",
  "risk-free", "tamper-proof", "fully audited" or "zero hallucination" — anywhere in
  product copy, docs or tests. CI enforces this.
- Every fleet transaction shown in the UI must resolve to its explorer page
  (HashScan or Etherscan) and carry its network badge.

## Workflow

1. Fork (or branch from `main`) and cut a feature branch:
   `feat/<short-name>`, `fix/<short-name>`, or `docs/<short-name>`.
2. Keep the tree green after every meaningful chunk — from the repository root:
   `npm run typecheck` (turbo: typegen + tsc), `npm run lint`, `npm run build`.
   Commit in conventional style (`feat:`, `fix:`, `docs:`, `chore:`).
3. Open a pull request against `main`. Rebase rather than merge when resolving drift.

## Pull-request checklist

- [ ] TypeScript compiles (`npm run typecheck`)
- [ ] ESLint clean (`npm run lint`)
- [ ] Production build passes (`npm run build`)
- [ ] No banned-claims phrasing introduced
- [ ] UI states covered: loading, empty, error — not just happy paths
- [ ] Numbers render with tabular monospace and follow the formatting spec
- [ ] New environment variables documented in `apps/web/.env.example`
- [ ] Non-obvious decisions logged in `DECISIONS.md`

## Repo layout

Turborepo workspace: `apps/web` (this Next.js product), `apps/contracts` (the Hardhat
project for `AgentGuardHook`), `packages/shared` (the canonical P&L engine package).
Shared tooling runs through Turbo from the root — see `turbo.json` and
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Code style

- TypeScript strict; server code stays under `apps/web/lib/server/` (and imports
  `server-only`).
- Client components only where interactivity demands it — data flows from the backend.
- Styling uses the tokens in `apps/web/app/globals.css` / `brand.md`; no inline hex values.
- Numbers always render `font-mono tabular-nums`.

## Reporting issues

Open a GitHub issue with reproduction steps and, for API behavior, the exact request
and response. Security matters follow [SECURITY.md](SECURITY.md) instead.
