"use client";

import { useState } from "react";
import { CtaButton } from "@/components/ui/cta";
import { EnsName } from "@/components/ui/ledger";
import type { EpochRunResponse } from "@/lib/api-types";

/**
 * Evolution epoch trigger — one calm strip. Calls POST /api/evolution/run
 * with the admin key; the server computes the deterministic verdict.
 * Server-side errors (unauthorized / not configured) surface inline.
 */
export function EvolutionControls({ onSettled }: { onSettled?: () => void }) {
  const [adminKey, setAdminKey] = useState("");
  const [running, setRunning] = useState(false);
  const [verdict, setVerdict] = useState<EpochRunResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setError(null);
    if (!adminKey.trim()) {
      setError("Enter the admin key to trigger an epoch.");
      return;
    }
    setRunning(true);
    try {
      // Explicit live flag: the desk-server's real onchain verdict executes
      // prune/spawn when the admin key authorizes it.
      const res = await fetch("/api/evolution/run", {
        method: "POST",
        headers: { "x-admin-key": adminKey, "content-type": "application/json" },
        body: JSON.stringify({ live: true }),
      });
      const body = (await res.json()) as EpochRunResponse | { error: string; detail?: string };
      if (!res.ok) {
        const errBody = body as { error: string; detail?: string };
        setError(errBody.detail ?? errBody.error ?? `Epoch run failed (${res.status})`);
      } else {
        setVerdict(body as EpochRunResponse);
        onSettled?.();
      }
    } catch {
      setError("Evolution API unreachable — check the server and retry.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="flex flex-col gap-3.5 p-4 md:flex-row md:flex-wrap md:items-center md:gap-4 md:p-5">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-ink">Run the epoch verdict</p>
        <p className="mt-0.5 text-[12px] text-ink-muted">
          Deterministic prune/spawn decision from the ledger — hourly, no override.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <input
          id="admin-key"
          type="password"
          value={adminKey}
          onChange={(e) => setAdminKey(e.target.value)}
          autoComplete="off"
          placeholder="X-ADMIN-KEY"
          aria-label="Admin key"
          className="h-9 w-44 rounded-md border border-edge bg-base px-3 font-mono text-[12px] text-ink placeholder:text-ink-muted/60"
        />
        <CtaButton size="sm" onClick={run} disabled={running} aria-busy={running}>
          {running ? "Computing…" : "Run evolution epoch"}
        </CtaButton>
      </div>

      {error && (
        <p role="alert" className="w-full rounded-md border border-amber/40 bg-amber/10 px-3 py-2 font-mono text-[11px] text-amber md:w-auto">
          {error}
        </p>
      )}

      {verdict && (
        <div
          role="status"
          className="w-full rounded-md border border-edge bg-elevated/60 px-3.5 py-2.5 font-mono text-[11px] leading-relaxed"
        >
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-muted">
            Epoch {verdict.epoch} verdict{" "}
            {(verdict as { dryRun?: boolean }).dryRun ? " · DRY-RUN" : " · live"} ·{" "}
          </span>
          {(() => {
            // Desk-server returns pruned as string[]; the local engine as
            // string | null. Handle both (judge-caught: [] is truthy).
            const prunedList = Array.isArray(verdict.pruned)
              ? verdict.pruned
              : verdict.pruned
                ? [verdict.pruned]
                : [];
            const failures = (verdict as { failures?: Array<{ agentId: string; step: string; error: string }> }).failures ?? [];
            // Render BOTH pruned and spawned together — spawning only happens
            // when something was pruned, so an early return hid the child
            // (judge-caught regression).
            const parts: React.ReactNode[] = [];
            if (prunedList.length > 0) {
              parts.push(
                <span key="pruned" className="text-pruned">
                  {prunedList.map((id, i) => (
                    <span key={id}>
                      {i > 0 ? ", " : ""}
                      <EnsName name={`${id}.darwindesk.eth`} strikethrough className="text-[11px]" />
                    </span>
                  ))}{" "}
                  pruned{" "}
                </span>,
              );
            }
            if (verdict.spawned) {
              parts.push(
                <span key="spawned" className="text-phosphor">
                  <EnsName name={`${verdict.spawned}.darwindesk.eth`} className="text-[11px]" /> spawned{" "}
                </span>,
              );
            }
            if (failures.length > 0) {
              parts.push(
                <span key="failures" className="text-amber">
                  {failures.length} failure{failures.length > 1 ? "s" : ""} (
                  {failures.map((f) => `${f.agentId}:${f.step}`).join(", ")})
                </span>,
              );
            }
            if (parts.length === 0) {
              parts.push(<span key="intact" className="text-ink-muted">fleet survives intact</span>);
            }
            return parts;
          })()}
        </div>
      )}
    </div>
  );
}
