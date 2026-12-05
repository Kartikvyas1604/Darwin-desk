import { MiniRow, MiniWindow } from "@/components/landing/pillar-visuals";
import { cn } from "@/lib/cn";

/**
 * Failure-state vignettes for the "problem" cards — each shows the exact
 * failure the copy describes, in the same terminal-window language as the
 * pillar cards. Pure DOM, server-rendered.
 */

/** Pain 1 — spend happens, the ledger doesn't. */
export function NoLedgerMini() {
  return (
    <MiniWindow title="app-server · spend trace">
      <div className="space-y-1.5 rounded-md border border-edge bg-elevated/60 px-2.5 py-2">
        <MiniRow>
          <span className="text-ink-muted">LLM call · chat completions</span>
          <span className="text-amber">−0.018 USDC</span>
        </MiniRow>
        <MiniRow>
          <span className="text-ink-muted">LLM call · chat completions</span>
          <span className="text-amber">−0.021 USDC</span>
        </MiniRow>
        <MiniRow>
          <span className="text-ink-muted">price feed · oracle</span>
          <span className="text-amber">−0.004 USDC</span>
        </MiniRow>
        <MiniRow>
          <span className="text-ink-muted">ledger</span>
          <span className="rounded border border-amber/40 px-1 text-amber">no record</span>
        </MiniRow>
      </div>
      <MiniRow className="mt-2">
        <span className="text-ink-muted">month-end invoice</span>
        <span className="text-pruned">$412.83 — surprise</span>
      </MiniRow>
    </MiniWindow>
  );
}

/** Pain 2 — the guarded process holds the guardrail. */
export function ConfigCapMini() {
  return (
    <MiniWindow title="app/risk.yml · advisory caps">
      <div className="space-y-1 rounded-md border border-edge bg-elevated/60 px-2.5 py-2 font-mono text-[10px] leading-relaxed">
        <p className="text-ink-muted">
          <span className="text-evm">maxSwap</span>: 50.00 USDC
        </p>
        <p className="text-ink-muted">
          <span className="text-evm">dailyLimit</span>: 200.00 USDC
        </p>
        <p className="text-ink-muted">
          <span className="text-evm">enforcedIn</span>: app code
        </p>
      </div>
      <div className="mt-2 rounded-md border border-pruned/30 bg-pruned/10 px-2.5 py-1.5">
        <MiniRow>
          <span className="text-pruned">✕ bypassed by own process</span>
          <span className="text-[8px] uppercase tracking-[0.12em] text-pruned">advisory</span>
        </MiniRow>
      </div>
      <MiniRow className="mt-2 text-ink-muted">
        <span>guardrails belong in the pool</span>
        <span>onchain ✕ here</span>
      </MiniRow>
    </MiniWindow>
  );
}

/** Pain 3 — offchain books can't prove who paid whom. */
export function BlindLedgerMini() {
  return (
    <MiniWindow title="accounting.json · offchain">
      <div className="space-y-1.5 rounded-md border border-edge bg-elevated/60 px-2.5 py-2">
        <MiniRow>
          <span className="text-ink-muted">revenue</span>
          <span className="text-ink">+2.00 USDC</span>
        </MiniRow>
        <MiniRow>
          <span className="text-ink-muted">counterparty</span>
          <span className="text-amber">??? — could be self</span>
        </MiniRow>
        <MiniRow>
          <span className="text-ink-muted">revenue</span>
          <span className="text-ink">+2.00 USDC</span>
        </MiniRow>
        <MiniRow>
          <span className="text-ink-muted">counterparty</span>
          <span className="text-amber">??? — unverifiable</span>
        </MiniRow>
      </div>
      <MiniRow className="mt-2">
        <span className="text-ink-muted">replay audit</span>
        <span className="text-pruned">✕ impossible — mutable source</span>
      </MiniRow>
    </MiniWindow>
  );
}

/** Shared chip row used by both card families. */
export function SpecChips({ items }: { items: readonly string[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-1.5">
      {items.map((spec) => (
        <li
          key={spec}
          className={cn(
            "rounded-full border border-edge px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-muted",
          )}
        >
          {spec}
        </li>
      ))}
    </ul>
  );
}
