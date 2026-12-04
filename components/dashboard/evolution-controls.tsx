"use client";

import { useState } from "react";
import { CtaButton } from "@/components/ui/cta";
import { EnsName } from "@/components/ui/ledger";
import type { EpochResult } from "@/hooks/use-fleet";

/**
 * Evolution controls — spec §7.3 panel 4. Admin-key gated epoch trigger;
 * the key field is type=password per the spec's threat model note.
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
    await new Promise((r) => setTimeout(r, 1600)); // deterministic compute + tx beat
    const result = onRunEpoch();
    setVerdict(result);
    setRunning(false);
  };

  return (
    <div className="flex flex-col gap-4 p-4">
      <p className="text-[12px] leading-relaxed text-ink-muted">
        One epoch = the deterministic survival verdict. Negative-margin agents are swept,
        revoked and deleted from ENSv2; the fittest survivor spawns a mutated child.
      </p>

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="admin-key" className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
            X-ADMIN-KEY
          </label>
          <input
            id="admin-key"
            type="password"
            value={adminKey}
            onChange={(e) => setAdminKey(e.target.value)}
            autoComplete="off"
            placeholder="demo: darwin-desk-2026"
            className="h-9 w-56 rounded-md border border-edge bg-base px-3 font-mono text-[12px] text-ink placeholder:text-ink-muted/60"
          />
        </div>
        <CtaButton onClick={run} disabled={running} aria-busy={running}>
          {running ? "Computing verdict…" : "Run evolution epoch"}
        </CtaButton>
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-amber/40 bg-amber/10 px-3 py-2 font-mono text-[11px] text-amber">
          {error}
        </p>
      )}

      {verdict && (
        <div
          role="status"
          className="rounded-md border border-edge bg-elevated/60 px-4 py-3.5 font-mono text-[11px] leading-relaxed"
        >
          <p className="uppercase tracking-[0.14em] text-ink-muted">Epoch verdict</p>
          <ul className="mt-2 space-y-1.5">
            {verdict.pruned && (
              <li className="text-pruned">
                <EnsName name={`${verdict.pruned}.darwindesk.eth`} strikethrough className="text-[12px]" /> pruned —
                balance swept, Hook revoked, endpoint cleared
              </li>
            )}
            {verdict.spawned && (
              <li className="text-phosphor">
                <EnsName name={`${verdict.spawned}.darwindesk.eth`} className="text-[12px]" /> spawned —
                quote price −5%, generation +1
              </li>
            )}
            {!verdict.pruned && !verdict.spawned && (
              <li className="text-ink-muted">No agent below floor — fleet survives intact</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
