"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { CtaButton, CtaLink } from "@/components/ui/cta";
import { STRATEGY_META } from "@/lib/fleet-meta";
import { formatUsdcAbsolute } from "@/lib/format";
import type { AgentSnapshotDTO } from "@/hooks/use-fleet";

interface QuoteRequirements {
  x402Version: number;
  error: string;
  accepts: Array<{
    scheme?: string;
    network?: string;
    maxAmountRequired: string;
    payTo: string;
    asset?: string;
    extra?: { facilitator?: string; feePayer?: string } | null;
  }>;
}

/**
 * Selected-agent summary. The x402 hire button performs the real flow: it
 * requests the quote endpoint, receives the live HTTP 402 payment
 * requirements, and displays exactly what a payer must settle — no fake
 * receipt is ever shown.
 */
export function SelectedSummary({ snapshot }: { snapshot: AgentSnapshotDTO }) {
  const [requirements, setRequirements] = useState<QuoteRequirements | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { agent } = snapshot;
  const pruned = agent.status === "PRUNED";
  const priceUsd = Number(BigInt(agent.x402QuotePriceMicroUsd)) / 1_000_000;

  const requestQuote = async () => {
    setError(null);
    setRequesting(true);
    try {
      const res = await fetch(`/api/agents/${agent.agentId}/quote`, { cache: "no-store" });
      if (res.status === 402) {
        setRequirements((await res.json()) as QuoteRequirements);
      } else {
        const body = (await res.json().catch(() => ({}))) as { error?: string; detail?: string };
        setError(body.detail ?? body.error ?? `Quote endpoint returned ${res.status}`);
      }
    } catch {
      setError("Quote endpoint unreachable — check the server and retry.");
    } finally {
      setRequesting(false);
    }
  };

  return (
    <div className="border-t border-edge bg-elevated/50 px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-muted">
          {STRATEGY_META[agent.strategyType].label}
        </p>
        <span className="font-mono text-[9px] text-ink-muted">gen {agent.generation}</span>
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-3">
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-muted">net P&L</p>
          <p className="mt-1 font-mono text-[15px] font-semibold tabular-nums">
            {formatUsdcAbsolute(BigInt(snapshot.netPnlMicroUsd), "detailed")}
          </p>
        </div>
        <div>
          <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink-muted">x402 price</p>
          <p className="mt-1 font-mono text-[15px] font-semibold text-ink tabular-nums">
            ${priceUsd.toFixed(4)}
          </p>
        </div>
      </div>

      <div className="mt-4">
        {pruned ? (
          <p className="rounded-md border border-pruned/30 bg-pruned/10 px-3 py-2 font-mono text-[10px] text-pruned">
            Revoked — uncontactable, permanently
          </p>
        ) : requirements ? (
          <div className="rounded-md border border-phosphor/30 bg-phosphor-dim/40 px-3 py-2.5">
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-phosphor">
              HTTP 402 · payment required
            </p>
            <dl className="mt-1.5 space-y-1 font-mono text-[10px]">
              <div className="flex justify-between gap-2">
                <dt className="text-ink-muted">amount</dt>
                <dd className="text-ink tabular-nums">
                  {(() => {
                    // HBAR (asset "0.0.0" / "HBAR") uses 10^8 tinybars; ERC-20
                    // tokens like USDC use 10^6 (judge-caught 100× inflation).
                    const acc = requirements.accepts[0]!;
                    const asset = acc.asset ?? "HBAR";
                    const isHbar = asset === "0.0.0" || asset === "HBAR";
                    const divisor = isHbar ? 100_000_000 : 1_000_000;
                    const label = isHbar ? "HBAR" : asset;
                    return `${(Number(BigInt(acc.maxAmountRequired)) / divisor).toFixed(4)} ${label}`;
                  })()}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="shrink-0 text-ink-muted">pay to</dt>
                <dd className="truncate text-ink" title={requirements.accepts[0]!.payTo}>
                  {requirements.accepts[0]!.payTo}
                </dd>
              </div>
              {requirements.accepts[0]!.scheme && (
                <div className="flex justify-between gap-2">
                  <dt className="shrink-0 text-ink-muted">scheme</dt>
                  <dd className="text-evm">{requirements.accepts[0]!.scheme}</dd>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <dt className="shrink-0 text-ink-muted">facilitator</dt>
                <dd className="truncate text-evm" title={requirements.accepts[0]!.extra?.facilitator ?? requirements.accepts[0]!.extra?.feePayer}>
                  {/* Live desk-server v2 402 carries extra.feePayer; local fallback carries extra.facilitator. Either may be a URL or a Hedera account id. */}
                  {(() => {
                    const raw = requirements.accepts[0]!.extra?.facilitator ?? requirements.accepts[0]!.extra?.feePayer ?? "blocky402";
                    return String(raw).replace(/^https:\/\//, "");
                  })()}
                </dd>
              </div>
            </dl>
            <p className="mt-1.5 text-[9px] leading-relaxed text-ink-muted">
              Settle via an x402 client and re-send with the payment-signature header to receive the
              quote.
            </p>
          </div>
        ) : (
          <CtaButton size="sm" onClick={requestQuote} aria-busy={requesting} disabled={requesting}>
            {requesting ? "Requesting quote…" : "Request x402 quote"}
          </CtaButton>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-2.5 rounded-md border border-amber/40 bg-amber/10 px-3 py-2 font-mono text-[10px] text-amber">
          {error}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between">
        <p className="text-[10px] text-ink-muted">
          ENSIP-25/26/31 records resolve on the dossier.
        </p>
        <CtaLink href={`/agents/${agent.agentId}`} variant="outline" size="sm">
          Dossier
          <ArrowUpRight className="size-3.5" aria-hidden />
        </CtaLink>
      </div>
      <p className="mt-1.5 font-mono text-[9px] text-ink-muted">
        {agent.hederaAccountId} · cap {formatUsdcAbsolute(BigInt(agent.maxSwapMicroUsd), "compact")}
      </p>
    </div>
  );
}
