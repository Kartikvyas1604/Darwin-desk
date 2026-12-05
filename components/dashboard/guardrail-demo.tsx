"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { CtaButton } from "@/components/ui/cta";
import { NetworkBadge } from "@/components/ui/badge";
import { truncateMid } from "@/lib/format";
import type { AgentState } from "@/lib/fleet";
import type { GuardrailTx } from "@/hooks/use-fleet";

type Scenario = "allowed" | "overCap" | "expired";

/**
 * Guardrail demo — mirrors AgentGuardHook v2 (Contracts/contracts): every
 * swap carries an EIP-712 SwapAuth signature; the hook checks signature
 * validity, exact-input, authorization, cap and the rolling daily limit.
 */
export function GuardrailDemo({
  agents,
  onRun,
}: {
  agents: AgentState[];
  onRun: (agentId: string, overCap: boolean, expired?: boolean) => GuardrailTx;
}) {
  const [results, setResults] = useState<GuardrailTx[]>([]);
  const [busy, setBusy] = useState<Scenario | null>(null);
  const active = agents.filter((a) => a.status === "ACTIVE");
  const [agentId, setAgentId] = useState(active[0]?.agentId ?? "guard-01");

  const run = async (scenario: Scenario) => {
    setBusy(scenario);
    // Small beat so the signing + verification beat is perceivable.
    await new Promise((r) => setTimeout(r, 900));
    const tx = onRun(agentId, scenario === "overCap", scenario === "expired");
    setResults((prev) => [tx, ...prev].slice(0, 4));
    setBusy(null);
  };

  return (
    <div className="flex flex-col gap-4 p-4 md:p-5">
      <p className="text-[12px] leading-relaxed text-ink-muted">
        Every swap signs an EIP-712 <span className="font-mono text-ink">SwapAuth</span>{" "}
        (agent · router · pool · amount · nonce · deadline ≤ 300s). The hook verifies it
        onchain — then enforces cap, daily limit and authorization.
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

      <div className="grid gap-2.5 sm:grid-cols-3">
        <CtaButton variant="ghost" size="sm" onClick={() => run("allowed")} disabled={busy !== null} aria-busy={busy === "allowed"}>
          {busy === "allowed" ? "Signing…" : "Compliant swap"}
        </CtaButton>
        <CtaButton
          variant="outline"
          size="sm"
          className="border-pruned/40 text-pruned hover:border-pruned hover:text-pruned"
          onClick={() => run("overCap")}
          disabled={busy !== null}
          aria-busy={busy === "overCap"}
        >
          {busy === "overCap" ? "Signing…" : "Over-cap swap"}
        </CtaButton>
        <CtaButton
          variant="outline"
          size="sm"
          className="border-amber/40 text-amber hover:border-amber hover:text-amber"
          onClick={() => run("expired")}
          disabled={busy !== null}
          aria-busy={busy === "expired"}
        >
          {busy === "expired" ? "Signing…" : "Expired signature"}
        </CtaButton>
      </div>

      {results.length === 0 ? (
        <div className="rounded-md border border-edge bg-elevated/60 px-4 py-6 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
            No hook verdicts yet
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">
            Run the trio to see allowed, cap-reverted and signature-reverted outcomes.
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
                  {tx.allowed
                    ? `swap $${tx.amount} allowed · AgentSwapAllowed`
                    : tx.check === "signature"
                      ? "reverted · SignatureExpired"
                      : "reverted · AgentCapExceeded"}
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
                  {tx.allowed ? truncateMid(tx.txRef, 6, 4) : truncateMid(tx.reason ?? "", 16, 4)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
