import { ArrowUpRight, Check, X } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Miniature product surfaces embedded in the landing cards — real UI vignettes
 * (x402 receipt, ENSv2 tree, hook verdicts, failure states, floor preview)
 * instead of text walls. Pure DOM, server-rendered, zero image weight.
 */

export function MiniWindow({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("overflow-hidden rounded-lg border border-edge bg-base", className)}>
      <div className="flex items-center gap-1.5 border-b border-edge px-3 py-2">
        <span className="size-1.5 rounded-full bg-pruned/70" aria-hidden />
        <span className="size-1.5 rounded-full bg-amber/70" aria-hidden />
        <span className="size-1.5 rounded-full bg-phosphor/70" aria-hidden />
        <span className="ml-1.5 truncate font-mono text-[9px] tracking-[0.08em] text-ink-muted">
          {title}
        </span>
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

export function MiniRow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p className={cn("flex items-center justify-between gap-2 font-mono text-[10px] leading-relaxed", className)}>
      {children}
    </p>
  );
}

/** Pillar 1 — the x402 money moment: 402 → settle → log. */
export function X402Mini() {
  return (
    <MiniWindow title="guard-01 · x402 risk quote">
      <MiniRow className="text-ink-muted">
        <span className="truncate">GET /api/x402/risk-quote</span>
        <span className="flex gap-1">
          <span className="rounded border border-amber/40 px-1 text-amber">402</span>
          <span className="text-ink-muted">→</span>
          <span className="rounded border border-phosphor/40 px-1 text-phosphor">200</span>
        </span>
      </MiniRow>
      <div className="mt-2 space-y-1.5 rounded-md border border-edge bg-elevated/60 px-2.5 py-2">
        <MiniRow>
          <span className="text-ink-muted">x402 quote · external agent</span>
          <span className="text-phosphor">+0.0200 USDC</span>
        </MiniRow>
        <MiniRow>
          <span className="text-ink-muted">LLM inference paid</span>
          <span className="text-amber">−0.0042 USDC</span>
        </MiniRow>
        <MiniRow>
          <span className="text-ink-muted">HCS #4821 · signed · ≤900 B</span>
          <span className="inline-flex items-center gap-1 text-phosphor">
            HashScan <ArrowUpRight className="size-2.5" aria-hidden />
          </span>
        </MiniRow>
      </div>
      <div className="mt-2.5 flex gap-1" aria-hidden>
        <span className="h-1 flex-1 rounded-full bg-phosphor/70" />
        <span className="h-1 flex-1 rounded-full bg-phosphor/70" />
        <span className="h-1 flex-1 rounded-full bg-phosphor/25" />
      </div>
      <p className="mt-1.5 font-mono text-[8px] uppercase tracking-[0.14em] text-ink-muted">
        settle → infer → log · ~3s finality
      </p>
    </MiniWindow>
  );
}

/** Pillar 2 — the namespace as org chart, live subtree. */
export function FleetTreeMini() {
  const rows = [
    { name: "guard-01", status: "active" as const, gen: 1 },
    { name: "maker-02", status: "active" as const, gen: 1 },
    { name: "guard-04", status: "active" as const, gen: 2 },
    { name: "scout-03", status: "pruned" as const, gen: 1 },
  ];
  return (
    <MiniWindow title="*.darwindesk.eth · ENSv2 subtree">
      <MiniRow className="text-ink">
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full border border-phosphor/50" aria-hidden />
          darwindesk.eth
        </span>
        <span className="text-[8px] uppercase tracking-[0.14em] text-ink-muted">root</span>
      </MiniRow>
      <ul className="mt-1.5 space-y-1 border-l border-edge pl-2.5">
        {rows.map((row) => (
          <li key={row.name}>
            <MiniRow>
              <span
                className={cn(
                  "flex items-center gap-1.5",
                  row.status === "pruned" && "text-pruned line-through decoration-pruned/50",
                )}
              >
                <span
                  className={cn(
                    "size-1 rounded-full",
                    row.status === "pruned" ? "bg-pruned" : "bg-phosphor pulse-dot text-phosphor",
                  )}
                  aria-hidden
                />
                {row.name}
              </span>
              <span className="text-ink-muted">gen {row.gen}</span>
            </MiniRow>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-center justify-between rounded-md border border-edge bg-elevated/60 px-2.5 py-1.5">
        <span className="font-mono text-[9px] text-ink-muted">{`ENSIP-25 = "1"`}</span>
        <span className="font-mono text-[9px] text-evm">endpoint[mcp] ✓</span>
      </div>
    </MiniWindow>
  );
}

/** Pillar 3 — the hook's verdict pair, allowed vs reverted. */
export function HookMini() {
  return (
    <MiniWindow title="AgentGuardHook · beforeSwap">
      <div className="space-y-1.5">
        <div className="rounded-md border border-phosphor/30 bg-phosphor-dim/40 px-2.5 py-1.5">
          <MiniRow>
            <span className="flex items-center gap-1.5 text-phosphor">
              <Check className="size-3" strokeWidth={2.5} aria-hidden />
              swap $38.20 ≤ cap $50.00
            </span>
            <span className="text-[8px] uppercase tracking-[0.14em] text-phosphor">allowed</span>
          </MiniRow>
          <p className="mt-0.5 font-mono text-[9px] text-ink-muted">AgentSwapAllowed(guard-01)</p>
        </div>
        <div className="rounded-md border border-pruned/30 bg-pruned/10 px-2.5 py-1.5">
          <MiniRow>
            <span className="flex items-center gap-1.5 text-pruned">
              <X className="size-3" strokeWidth={2.5} aria-hidden />
              swap $120.00 &gt; cap $50.00
            </span>
            <span className="text-[8px] uppercase tracking-[0.14em] text-pruned">reverted</span>
          </MiniRow>
          <p className="mt-0.5 font-mono text-[9px] text-ink-muted">AgentCapExceeded(agent, …)</p>
        </div>
      </div>
      <MiniRow className="mt-2 text-ink-muted">
        <span>volatility breaker armed</span>
        <span>≤95k gas</span>
      </MiniRow>
    </MiniWindow>
  );
}
