# Brand — DarwinDesk

**Direction:** Bio-Terminal — Workstation-Dense layout × bioluminescent evolution-lab accents. Dark-native.
Bloomberg Terminal × a genetics lab. The product is a Darwinian survival arena for autonomous DeFi
agents: agents either earn real revenue or get pruned from the namespace. The UI should feel like a
scientific instrument that watches natural selection happen onchain.

## Voice

- Terse, declarative, active. "Fleet net P&L" not "Here is the current profit of your fleet."
- Honest by design: testnet activity is always labeled `Hedera Testnet` / `Sepolia`; never imply mainnet revenue.
- Forbidden phrasing (hard CI rule from the spec): "guaranteed profit", "risk-free", "tamper-proof",
  "fully audited", "zero hallucination", "100% safe". Never say "hedge fund".
- Vocabulary: fleet, agent, epoch, prune, spawn, survival floor, margin, ledger, guardrail, verdict.
- Numbers are nouns. A P&L figure is stated to 4 decimals in USDC, always signed.

## Palette

Deliberate near-black base with a green undertone — **not** pure `#000`. Surfaces lift by shade.
One dominant accent (phosphor green = survival). Red is reserved exclusively for pruned/destructive.
Amber for warnings (zero-revenue agents, volatility breaker). Blue is semantic info (EVM/Sepolia side).

| Token | Value | Role |
|---|---|---|
| `--bg-base` | `#070B09` | Page background |
| `--bg-surface` | `#0B110D` | Panels, cards |
| `--bg-elevated` | `#101812` | Popovers, modals, table headers |
| `--border` | `#1D2A21` | 1px panel borders |
| `--border-strong` | `#2A3D2F` | Hover / active borders |
| `--fg` | `#E6F1E8` | Primary text (soft green-white, never pure white) |
| `--fg-muted` | `#AAC6B4` | Secondary text (≥ 8:1 on base — muted must never whisper) |
| `--phosphor` | `#3BF08B` | Survival accent: active agents, revenue, CTAs |
| `--pruned` | `#FF5D5D` | Pruned agents, reverts, negative P&L |
| `--amber` | `#FFB224` | Warnings, zero-revenue flags, volatility breaker |
| `--evm-blue` | `#7FB5FF` | Sepolia / Uniswap v4 semantic info |

Contrast rules: body text ≥ 4.5:1 on its surface; muted text never below 4.5:1; phosphor-on-dark is
for accents, statuses and large numerals, and always ≥ 3:1. Every green/red P&L direction is paired
with a `+`/`−` sign (color-blind safe).

## Typography

- **Display / headlines:** Space Grotesk (`next/font/google`) — tight tracking `-0.02em` to `-0.04em`, weight 500–700.
- **UI + body:** Geist Sans — 13–16px body, comfortable line-height.
- **Numerals / code / ENS names / hashes:** Geist Mono — `tabular-nums` mandatory on any changing figure.
  ENS names (`guard-01.darwindesk.eth`) always render in mono.
- Scale: 12 / 13 / 14 / 16 / 18 / 24 / 32 / 48 / 64 / 88 (hero). Three weights max per view.

## Surfaces & shape

- Radius: cards & panels `rounded-lg` (8px); buttons/inputs `rounded-md`; pills `rounded-full`. Never mixed per class.
- Separation: 1px borders + background shade. No drop shadows on panels; soft shadow only for overlays.
- Texture: faint 24px grid + scanline gradient allowed at ≤ 6% opacity on hero/backdrops only.
- Density: marketing pages comfortable (24–96px section rhythm); `/floor` dashboard dense (8–12px paddings, 13px type).

## Motion

- Crisp, functional, no bounce. Micro 100–150ms ease-out; reveals 300–500ms; never > 500ms for interactive elements.
- GSAP ScrollTrigger for landing reveals + counters; Lenis smooth scroll (disabled when `prefers-reduced-motion: reduce`).
- Three.js scenes: slow ambient drift, pointer parallax ≤ subtle; paused for reduced-motion (static frame).
- Every animation answers: state change, causality, or feedback. Marquees/auto-scroll are banned.
- Data-direction flashes: P&L updates flash green/red ~300ms, then settle (no stuck color).

## Signature motifs

- **Prune/spawn language:** alive = phosphor pulse dot; pruned = red strikethrough mono name.
- **Network badges** on every transaction: `HEDERA MAINNET` / `HEDERA TESTNET` / `SEPOLIA` / `UNICHAIN SEPOLIA`.
- **Ledger rows** with sequence numbers (`HCS #4821`) and explorer links.
- **State hash** displayed as truncated mono (`9f3a…c41d`) with "deterministic replay" framing.

## Assets

- `components/brand/logo.tsx` — the LogoMark: the Twemoji "DNA" artwork (MIT, via
  SVG Repo — github.com/twitter/twemoji) recolored 1:1 to the palette. Attribution is
  embedded in the SVG file comments; the mark reads cleanly at emoji sizes, which is
  why it survives favicon scaling.
- `apps/web/app/icon.svg` — favicon (transparent, recolored mark, centered).
  `apps/web/public/mark.svg` — bare mark. `apps/web/public/readme-logo-{light,dark}.svg`
  — README lockups swapped by GitHub's color-scheme.
- The OG image (`apps/web/app/opengraph-image.tsx`) keeps the abstract helix geometry as
  a backdrop motif.
