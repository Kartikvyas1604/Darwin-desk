"use client";

import { CtaButton } from "@/components/ui/cta";
import { SEPOLIA_CHAIN_ID, useWallet } from "@/hooks/use-wallet";
import { cn } from "@/lib/cn";

/**
 * Header wallet control — connect / address / chain guard. The wallet is the
 * signer for the EIP-712 SwapAuth the hook consumes; nothing is custodied.
 */
export function WalletButton() {
  const wallet = useWallet();

  if (wallet.available === null) {
    return <span className="hidden w-28 sm:inline-block" aria-hidden />;
  }

  if (!wallet.available) {
    return (
      <span className="hidden items-center gap-2 rounded-md border border-edge bg-surface px-3 py-2 text-[12px] text-ink-muted sm:inline-flex">
        No EVM wallet
      </span>
    );
  }

  if (!wallet.address) {
    return (
      <CtaButton
        size="sm"
        onClick={wallet.connect}
        disabled={wallet.connecting}
        aria-busy={wallet.connecting}
        className="hidden sm:inline-flex"
      >
        {wallet.connecting ? "Connecting…" : "Connect wallet"}
      </CtaButton>
    );
  }

  const wrongChain = wallet.chainId !== null && wallet.chainId !== SEPOLIA_CHAIN_ID;

  return (
    <span
      className={cn(
        "hidden items-center gap-2.5 rounded-md border bg-surface px-3 py-2 font-mono text-[12px] sm:inline-flex",
        wrongChain ? "border-amber/40 text-amber" : "border-edge-strong text-ink",
      )}
      title={wallet.address}
    >
      <span
        className={cn("size-1.5 rounded-full", wrongChain ? "bg-amber" : "bg-phosphor pulse-dot text-phosphor")}
        aria-hidden
      />
      <span className="tabular-nums">
        {wallet.address.slice(0, 6)}…{wallet.address.slice(-4)}
      </span>
      {wrongChain ? (
        <button
          type="button"
          onClick={wallet.switchToSepolia}
          className="rounded border border-amber/50 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.1em] text-amber transition-colors duration-100 hover:bg-amber/10"
        >
          Switch to Sepolia
        </button>
      ) : (
        <button
          type="button"
          onClick={wallet.disconnect}
          className="text-[10px] uppercase tracking-[0.1em] text-ink-muted transition-colors duration-100 hover:text-ink"
          aria-label="Disconnect wallet"
        >
          ✕
        </button>
      )}
    </span>
  );
}
