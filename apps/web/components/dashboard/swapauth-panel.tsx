"use client";

import { useState } from "react";
import { CtaButton } from "@/components/ui/cta";
import { HOOK_POLICY } from "@/lib/fleet-meta";
import { encodeHookData, signSwapAuth } from "@/lib/client/swapauth";
import { useWallet } from "@/hooks/use-wallet";
import { cn } from "@/lib/cn";

interface Check {
  id: string;
  label: string;
  pass: boolean;
  detail: string;
}

/**
 * SwapAuth signing — the real authentication step the hook consumes. The
 * connected wallet signs the EIP-712 SwapAuth; the server then verifies it
 * with the exact check order AgentGuardHook v2 runs in beforeSwap (deadline,
 * exact-input, signature recovery, nonce unused, authorization) using live
 * onchain reads.
 *
 * Router/pool come from DEMO_ROUTER_ADDRESS + DEMO_POOL_ID — the pool the
 * team's demo script creates on Sepolia. Unset → the panel says so.
 */
export function SwapAuthPanel({ authorizedAgents }: { authorizedAgents: string[] }) {
  const wallet = useWallet();
  const router = process.env.NEXT_PUBLIC_DEMO_ROUTER_ADDRESS;
  const poolId = process.env.NEXT_PUBLIC_DEMO_POOL_ID;
  const configured = Boolean(router && poolId);

  const [signing, setSigning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [valid, setValid] = useState<boolean | null>(null);
  const [hookData, setHookData] = useState<string | null>(null);

  const isAuthorizedAgent =
    wallet.address !== null && authorizedAgents.some((a) => a.toLowerCase() === wallet.address!.toLowerCase());

  const sign = async () => {
    setError(null);
    setChecks(null);
    setValid(null);
    setHookData(null);
    if (!wallet.address || !wallet.available || !router || !poolId) return;
    setSigning(true);
    try {
      const provider = window.ethereum!;
      const now = Math.floor(Date.now() / 1000);
      const params = {
        agent: wallet.address,
        router,
        poolId,
        zeroForOne: true,
        amountSpecified: -4_000_000_000n, // $4.00 exact-input, within the $50 cap
        nonce: BigInt(now) * 1000n + BigInt(Math.floor(now % 1000)),
        deadline: BigInt(now + 240),
      };
      const signature = await signSwapAuth(provider, wallet.address, params);
      const encoded = encodeHookData(params, signature);
      setHookData(encoded);

      const res = await fetch("/api/hook/verify-swapauth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...params,
          amountSpecified: params.amountSpecified.toString(), // JSON-safe bigint
          sqrtPriceLimitX96: "4295128740",
          nonce: params.nonce.toString(),
          deadline: params.deadline.toString(),
          signature,
        }),
      });
      const body = (await res.json()) as { checks?: Check[]; error?: string };
      if (body.checks) {
        setChecks(body.checks);
        setValid(body.checks.every((c) => c.pass));
      } else {
        setError(body.error ?? `Verify endpoint returned ${res.status}`);
      }
    } catch (err) {
      const e = err as { code?: number; message?: string };
      setError(e.code === 4001 ? "Signature rejected in the wallet." : e.message ?? "Signing failed.");
    } finally {
      setSigning(false);
    }
  };

  return (
    <div className="rounded-md border border-edge bg-elevated/60 p-4">
      <p className="text-[12px] leading-relaxed text-ink-muted">
        The real authentication step: your wallet signs the EIP-712{" "}
        <span className="font-mono text-ink">SwapAuth</span> the hook consumes in hookData.
        The server then verifies it with the exact check order{" "}
        <a
          href={`https://sepolia.etherscan.io/address/${HOOK_POLICY.hookAddress}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-ink underline decoration-edge-strong underline-offset-4 hover:text-phosphor"
        >
          AgentGuardHook v2 ↗
        </a>{" "}
        runs in beforeSwap — including a live nonce + authorization read.
      </p>

      {!wallet.address && (
        <p className="mt-3 rounded-md border border-amber/30 bg-amber/5 px-3 py-2 text-[11px] text-amber">
          Connect a wallet to sign — the signer must be the agent address the hook policy
          names.
        </p>
      )}
      {wallet.address && !isAuthorizedAgent && (
        <p className="mt-3 rounded-md border border-amber/30 bg-amber/5 px-3 py-2 text-[11px] leading-relaxed text-amber">
          {wallet.address.slice(0, 10)}…{wallet.address.slice(-4)} has no policy on the hook
          yet — the owner must run{" "}
          <code className="font-mono">setAgentPolicy</code> for this address. Signature
          verification will report that fact honestly.
        </p>
      )}
      {!configured && (
        <p className="mt-3 rounded-md border border-amber/30 bg-amber/5 px-3 py-2 text-[11px] leading-relaxed text-amber">
          Router/pool not configured — set{" "}
          <code className="font-mono">NEXT_PUBLIC_DEMO_ROUTER_ADDRESS</code> +{" "}
          <code className="font-mono">NEXT_PUBLIC_DEMO_POOL_ID</code> (printed by the demo
          script when it creates the Sepolia pool).
        </p>
      )}

      <div className="mt-3.5">
        <CtaButton
          size="sm"
          onClick={sign}
          disabled={signing || !configured || !wallet.address}
          aria-busy={signing}
        >
          {signing ? "Waiting for wallet…" : "Sign SwapAuth + verify"}
        </CtaButton>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-md border border-amber/40 bg-amber/10 px-3 py-2 font-mono text-[11px] text-amber">
          {error}
        </p>
      )}

      {checks && (
        <div className="mt-3.5" role="status">
          <p
            className={cn(
              "font-mono text-[10px] uppercase tracking-[0.14em]",
              valid ? "text-phosphor" : "text-pruned",
            )}
          >
            {valid ? "All checks pass — swap would be allowed" : "One or more checks fail — swap would revert"}
          </p>
          <ul className="mt-2 space-y-1.5">
            {checks.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-3 font-mono text-[10px]">
                <span className={cn("flex items-center gap-1.5", c.pass ? "text-phosphor" : "text-pruned")}>
                  {c.pass ? "✓" : "✕"} {c.label}
                </span>
                <span className="max-w-[55%] truncate text-ink-muted" title={c.detail}>
                  {c.detail}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {hookData && (
        <div className="mt-3 rounded-md border border-edge bg-base px-3 py-2.5">
          <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-muted">
            hookData (abi-encoded SwapAuth + signature)
          </p>
          <p className="mt-1 break-all font-mono text-[9px] leading-relaxed text-ink-muted" title={hookData}>
            {hookData.slice(0, 98)}…
          </p>
        </div>
      )}
    </div>
  );
}
