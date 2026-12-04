"use client";

import { useState } from "react";
import { CtaButton } from "@/components/ui/cta";
import { EnsName } from "@/components/ui/ledger";
import type { EpochResult } from "@/hooks/use-fleet";

/**
 * Evolution epoch trigger — one calm strip. Admin-gated; the key field is
 * type=password per the spec's threat model note.
 */
export function EvolutionControls({
  onRunEpoch,
}: {
  onRunEpoch: () => EpochResult;
}) {
  const [adminKey, setAdminKey] = useState("");
  const [running, setRunning] = useState(false);
  const [verdict, setVerdict] = useState<EpochResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setError(null);
    if (!adminKey.trim()) {
      setError("Enter the admin key to trigger an epoch.");
      return;
    }
    setRunning(true);
    await new Promise((r) => setTimeout(r, 1600));
    setVerdict(onRunEpoch());
    setRunning(false);
  };

  return (
    <div className="flex flex-col gap-3.5 p-4 md:flex-row md:items-center md:gap-4 md:p-5">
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
            Epoch verdict ·{" "}
          </span>
          {verdict.pruned && (
            <span className="text-pruned">
              <EnsName name={`${verdict.pruned}.darwindesk.eth`} strikethrough className="text-[11px]" /> pruned{" "}
            </span>
          )}
          {verdict.spawned && (
            <span className="text-phosphor">
              <EnsName name={`${verdict.spawned}.darwindesk.eth`} className="text-[11px]" /> spawned{" "}
            </span>
          )}
          {!verdict.pruned && !verdict.spawned && (
            <span className="text-ink-muted">fleet survives intact</span>
          )}
        </div>
      )}
    </div>
  );
}
