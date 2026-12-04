"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { CtaButton } from "@/components/ui/cta";
import { NetworkBadge } from "@/components/ui/badge";
import { truncateMid } from "@/lib/format";
import type { AgentState } from "@/lib/fleet";
import type { GuardrailTx } from "@/hooks/use-fleet";

/**
 * Guardrail demo — spec §7.3 panel 4. Fires a compliant and an over-cap swap
 * through the (simulated) AgentGuardHook and shows the onchain verdict pair.
 */
export function GuardrailDemo({
  agents,
  onRun,
}: {
  agents: AgentState[];
  onRun: (agentId: string, overCap: boolean) => GuardrailTx;
}) {
  const [results, setResults] = useState<GuardrailTx[]>([]);
  const [busy, setBusy] = useState<"allowed" | "blocked" | null>(null);
  const active = agents.filter((a) => a.status === "ACTIVE");
  const [agentId, setAgentId] = useState(active[0]?.agentId ?? "guard-01");

  const run = async (overCap: boolean) => {
    const mode = overCap ? "blocked" : "allowed";
    setBusy(mode);
    // Small beat so the loading state is perceivable, then the verdict lands.
    await new Promise((r) => setTimeout(r, 900));
    const tx = onRun(agentId, overCap);
    setResults((prev) => [tx, ...prev].slice(0, 4));
    setBusy(null);
  };

  return (
    <div className="flex flex-col gap-4 p-4">
      <p className="text-[12px] leading-relaxed text-ink-muted">
        Fire a compliant rebalance and a rogue over-cap trade through{" "}
        <span className="font-mono text-ink">AgentGuardHook.beforeSwap</span>. The hook
        enforces the policy — it doesn&apos;t negotiate with the agent.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="guard-agent" className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
          Agent
        </label>
        <select
          id="guard-agent"
          value={agentId}
          onChange={(e) => setAgentId(e.target.value)}
          className="h-8 rounded-md border border-edge bg-base px-2 font-mono text-[11px] text-ink focus-visible:shadow-none"
        >
          {active.map((a) => (
            <option key={a.agentId} value={a.agentId}>
              {a.ensName}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <CtaButton variant="ghost" onClick={() => run(false)} disabled={busy !== null} aria-busy={busy === "allowed"}>
          {busy === "allowed" ? "Signing…" : "Run compliant swap"}
        </CtaButton>
        <CtaButton
          variant="outline"
          className="border-pruned/40 text-pruned hover:border-pruned hover:text-pruned"
          onClick={() => run(true)}
          disabled={busy !== null}
          aria-busy={busy === "blocked"}
        >
          {busy === "blocked" ? "Signing…" : "Run over-cap swap"}
        </CtaButton>
      </div>

      {results.length === 0 ? (
        <div className="rounded-md border border-edge bg-elevated/60 px-4 py-6 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
            No hook verdicts yet
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">
            Run a pair to see the allowed tx and the revert, side by side.
          </p>
        </div>
      ) : (
        <ul className="grid gap-2.5">
          {results.map((tx, i) => (
            <li
              key={`${tx.txRef}-${i}`}
              className={cn(
                "flex flex-wrap items-center justify-between gap-2 rounded-md border px-3.5 py-2.5",
                tx.allowed ? "border-phosphor/30 bg-phosphor-dim/40" : "border-pruned/30 bg-pruned/10",
              )}
            >
              <span className="flex items-center gap-2">
                {tx.allowed ? (
                  <Check className="size-3.5 text-phosphor" strokeWidth={2.5} aria-hidden />
                ) : (
                  <X className="size-3.5 text-pruned" strokeWidth={2.5} aria-hidden />
                )}
                <span className="font-mono text-[11px] text-ink">
                  {tx.allowed ? `swap $${tx.amount} allowed` : "reverted"}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <NetworkBadge network={tx.network} />
                <span
                  className={cn(
                    "font-mono text-[10px]",
                    tx.allowed ? "text-phosphor" : "text-pruned",
                  )}
                  title={tx.reason}
                >
                  {tx.allowed ? `hook tx ${truncateMid(tx.txRef, 6, 4)}` : truncateMid(tx.reason ?? "", 18, 6)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
