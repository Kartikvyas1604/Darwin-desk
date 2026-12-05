# DECISIONS

Log of implementation decisions (spec rule §1.2 — record, don't stall).

- **2026-12-04 — Web app on Next.js 16 App Router instead of Vite SPA.** The repo was
  initialized as Next.js 16 + Tailwind 4 by the harness; server components render the
  ledger snapshot deterministically (hydration-safe SSG), while client islands cover the
  dashboard, simulators and 3D. Spec's `apps/web` layout maps 1:1 to `app/` + `components/`.
- **2026-12-04 — Money displayed at 4dp on KPI bars, 2dp elsewhere.** Spec §7.3 explicitly
  requests `$0.0000` on the top KPI bar; the number-formatting spec default (2dp) applies
  everywhere else. `formatUsdc(micros, { dp })` supports both.
- **2026-12-04 — Deterministic seeded demo data.** The backend does not exist yet; the UI runs
  on a seeded (`mulberry32`, fixed seed) event stream shaped exactly like `HcsLedgerEvent`.
  Hydration-safe: first client render equals SSR output; live ticks start after mount.
- **2026-12-04 — Relative times replaced by absolute UTC in ledger rows.** Relative "x ago"
  labels are hydration-prone and less audit-like; HCS ledger rows show `HH:MM:SS UTC`.
- **2026-12-04 — Simulators read the same seeded stream.** The epoch simulator and landing
  verdict blockquote derive their numbers from `computeFleetSnapshot(generateLedger())` so
  every number on the site agrees with every other number.
- **2026-12-04 — 3D scenes use raw three.js + R3F + drei primitives only.** No paid assets,
  no GLB downloads, no runtime font fetches (labels rendered as DOM, not 3D text). All MIT.
- **2026-12-04 — Verdict math kept honest.** scout-03's generated net P&L sits below the
  −$0.50 survival floor so the prune condition (`netPnl < floor`) is literally true in demo;
  the epoch simulator computes its verdict from the stream rather than quoting hardcoded copy.
- **2026-12-05 — Frontend aligned with the real contracts.** Read `Contracts/` end-to-end and
  updated the UI: guardrail demo now exercises the v2 EIP-712 SwapAuth flow (added an
  "expired signature" scenario mirroring `SignatureExpired`); protocol page lists all 13
  custom errors with groups, the real enforcement flow (breaker in afterSwap, refunds,
  nonce/`cancelNonce`, exact-input only, Ownable2Step + `RenounceDisabled`) and the deployed
  v2 address with the superseded-v1 note; P&L switched to per-epoch semantics with
  `dedupeByTxRef` and full I1 (fleet accounts + `self` excluded) to mirror
  `Contracts/packages/shared/src/pnlEngine.ts`; scout profiles adjusted so the per-epoch
  prune verdict fires via the zero-revenue rule, honestly labeled; pruned agents' books stop
  at their prune epoch.
- **2026-12-05 — Backend built into the Next server; frontend serves zero mock data.**
  `lib/engine/pnl.ts` ports the contracts' P&L engine (per-epoch, dedupe, full I1, canonical
  JSON + real sha256). `lib/server/store.ts` event-sources from the Hedera Mirror Node when
  `HEDERA_MIRROR_URL`/`HCS_TOPIC_ID` are set, else serves the seeded deterministic stream
  through the identical engine. Route handlers: health, fleet, dossier, x402 quote (real
  HTTP 402; settlement delegated to the configured Blocky402 facilitator, never faked) and
  admin-gated evolution run that revalidates cached pages. Client polls `/api/fleet` with
  loading/error/empty states; `lib/fleet.ts` (the old mock) is deleted from the client
  bundle entirely.
- **2026-12-05 — All simulated paths removed; every surface is a real source.** The seeded
  stream is gone from the serving path: events come only from the Hedera Mirror Node
  (unset → zero books with explicit connect guidance). The fleet roster became operator
  configuration (`FLEET_AGENTS_JSON` / `fleet.config.json`, validated at load). The
  guardrail tab now performs live onchain reads of AgentGuardHook v2 over public RPC
  (`/api/hook`): owner, breaker params, per-agent authorization and policy — no simulation.
  The x402 "Hire" button performs the real quote flow (402 → displayed payment
  requirements). The epoch simulator was replaced by the real epoch console backed by
  `POST /api/evolution/run`. Fake tx hashes on the landing guardrail cards were replaced by
  the deployed hook address and the real script that mints the tx pair.
- **2026-12-05 — Copy pass.** Removed event/hackathon references and disclaimer-style lines
  from the UI; kept only factual, useful statements (network badges, explorer links, setup
  guidance). README "Limitations" replaced with "Deployment notes" + a concrete
  "Running for real" checklist.
- **2026-12-05 — Turborepo conversion completed across the whole workspace.** `apps/web`
  (Next.js product), `apps/contracts` (Hardhat), `packages/shared` (engine), plus the
  teammate services discovered mid-move: `apps/desk-server` (ENS adapter service) and
  `apps/hedera-spike`, both wired as workspaces. Turbo tasks: typecheck / lint / test /
  build. The shared package's `node --test test/` invocation was fixed to a glob
  (`test/*.test.ts`) for Node 24, and its 10 golden-vector tests pass in CI.
- **2026-12-05 — README logo reworked to per-theme lockups.** Both variants regenerate
  from the original Twemoji path list with a strict per-theme 1:1 color map (light: deep
  greens for white backgrounds; dark: phosphor for dark backgrounds); GitHub swaps them
  via `prefers-color-scheme`. Namespaced as `readme-logo-{light,dark}.svg` to bust the
  camo cache.
- **2026-12-04 — Hero 3D model parked, not deleted.** After two rounds of user feedback the
  FleetConstellation was removed from the homepage (`components/three/fleet-constellation*.tsx`
  remain in the tree, unreferenced, so the scene can be re-enabled by re-adding one import).
  The hero relies on grid/scanline/glow backdrops; the DNA motif lives on `/evolution` via
  `GenerationalHelix`.
