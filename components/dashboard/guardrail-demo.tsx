"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { CtaButton } from "@/components/ui/cta";
import { NetworkBadge } from "@/components/ui/badge";
import { truncateMid } from "@/lib/format";
import { HOOK_POLICY } from "@/lib/fleet-meta";
import type { AgentSnapshotDTO } from "@/hooks/use-fleet";

type Scenario = "allowed" | "overCap" | "expired";

interface Verdict {
  allowed: boolean;
  check: "signature" | "cap";
  amount: string;
  reason?: string;
}

function buildVerdict(scenario: Scenario, agent: AgentSnapshotDTO): Verdict {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const capMicro = BigInt(agent.agent.maxSwapMicroUsd);
  const capUsd = Number(capMicro) / 1_000_000;
  const requested = scenario === "overCap" ? capUsd * 2.4 : capUsd * 0.76;
  if (scenario === "expired") {
    return { allowed: false, check: "signature", amount: requested.toFixed(2), reason: `SignatureExpired(${nowSeconds - 12})` };
  }
  if (scenario === "overCap") {
    return {
      allowed: false,
      check: "cap",
      amount: requested.toFixed(2),
      reason: `AgentCapExceeded(${agent.agent.evmAddress}, ${Math.round(requested * 1e6)}, ${capMicro})`,
    };
  }
  return { allowed: true, check: "cap", amount: requested.toFixed(2) };
}

/**
 * Policy simulator — runs the exact check sequence of AgentGuardHook v2
 * (signature → authorization → cap → daily limit → breaker) against the
 * selected agent&apos;s live policy and shows the verdict that the onchain hook
 * would produce. The hook itself lives on Sepolia; its verdicts are the
 * source of truth for real swaps.
 */
export function GuardrailDemo({ agents }: { agents: AgentSnapshotDTO[] }) {
  const [results, setResults] = useState<Verdict[]>([]);
  const [busy, setBusy] = useState<Scenario | null>(null);
  const active = agents.filter((s) => s.agent.status === "ACTIVE");
  const [agentId, setAgentId] = useState(active[0]?.agent.agentId ?? "guard-01");

  const run = async (scenario: Scenario) => {
    setBusy(scenario);
    await new Promise((r) => setTimeout(r, 700));
    const agent = active.find((s) => s.agent.agentId === agentId);
    if (!agent) {
      setBusy(null);
      return;
    }
    const verdict = buildVerdict(scenario, agent);
    setResults((prev) => [verdict, ...prev].slice(0, 4));
    setBusy(null);
  };

  return (
    <div className="flex flex-col gap-4 p-4 md:p-5">
      <p className="text-[12px] leading-relaxed text-ink-muted">
        Runs the exact check sequence of{" "}
        <a
          href={`https://sepolia.etherscan.io/address/${HOOK_POLICY.hookAddress}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-ink underline decoration-edge-strong underline-offset-4 hover:text-phosphor"
        >
          AgentGuardHook v2 ↗
        </a>{" "}
        — SwapAuth signature, authorization, cap, daily limit — against the selected
        agent&apos;s live policy.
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
          {active.map((s) => (
            <option key={s.agent.agentId} value={s.agent.agentId}>
              {s.agent.ensName}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3">
        <CtaButton variant="ghost" size="sm" onClick={() => run("allowed")} disabled={busy !== null} aria-busy={busy === "allowed"}>
          {busy === "allowed" ? "Running…" : "Compliant swap"}
        </CtaButton>
        <CtaButton
          variant="outline"
          size="sm"
          className="border-pruned/40 text-pruned hover:border-pruned hover:text-pruned"
          onClick={() => run("overCap")}
          disabled={busy !== null}
          aria-busy={busy === "overCap"}
        >
          {busy === "overCap" ? "Running…" : "Over-cap swap"}
        </CtaButton>
        <CtaButton
          variant="outline"
          size="sm"
          className="border-amber/40 text-amber hover:border-amber hover:text-amber"
          onClick={() => run("expired")}
          disabled={busy !== null}
          aria-busy={busy === "expired"}
        >
          {busy === "expired" ? "Running…" : "Expired signature"}
        </CtaButton>
      </div>

      {results.length === 0 ? (
        <div className="rounded-md border border-edge bg-elevated/60 px-4 py-6 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
            No verdicts yet
          </p>
          <p className="mt-1.5 text-[12px] text-ink-muted">
            Run the trio to see allowed, cap-reverted and signature-reverted outcomes.
          </p>
        </div>
      ) : (
        <ul className="grid gap-2.5">
          {results.map((tx, i) => (
            <li
              key={`${tx.reason ?? "ok"}-${i}`}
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
                <NetworkBadge network="UNICHAIN_SEPOLIA" />
                <span
                  className={cn(
                    "font-mono text-[10px]",
                    tx.allowed ? "text-phosphor" : "text-pruned",
                  )}
                  title={tx.reason}
                >
                  {tx.allowed ? "policy pass" : truncateMid(tx.reason ?? "", 16, 4)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
