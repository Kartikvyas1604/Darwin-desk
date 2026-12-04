import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatUsdcSigned } from "@/lib/format";
import type { Network } from "@/components/ui/badge";

/** ENS name in mono — the product's atomic identity primitive. */
export function EnsName({
  name,
  className,
  strikethrough = false,
}: {
  name: string;
  className?: string;
  strikethrough?: boolean;
}) {
  const [label, rest] = splitEns(name);
  return (
    <span
      className={cn(
        "font-mono text-[13px] tracking-tight",
        strikethrough && "text-pruned line-through decoration-pruned/60",
        className,
      )}
      dir="ltr"
    >
      {label}
      <span className="text-ink-muted">.{rest}</span>
    </span>
  );
}

function splitEns(name: string): [string, string] {
  const idx = name.indexOf(".");
  if (idx === -1) return [name, ""];
  return [name.slice(0, idx), name.slice(idx + 1)];
}

const EXPLORERS: Record<Network, { tx: (ref: string) => string; account?: (ref: string) => string; label: string }> = {
  HEDERA_MAINNET: {
    tx: (ref) => `https://hashscan.io/mainnet/transaction/${ref}`,
    account: (ref) => `https://hashscan.io/mainnet/account/${ref}`,
    label: "HashScan",
  },
  HEDERA_TESTNET: {
    tx: (ref) => `https://hashscan.io/testnet/transaction/${ref}`,
    account: (ref) => `https://hashscan.io/testnet/account/${ref}`,
    label: "HashScan",
  },
  SEPOLIA: {
    tx: (ref) => `https://sepolia.etherscan.io/tx/${ref}`,
    label: "Etherscan",
  },
  UNICHAIN_SEPOLIA: {
    tx: (ref) => `https://sepolia.uniscan.xyz/tx/${ref}`,
    label: "Uniscan",
  },
};

/** Explorer link for a transaction reference, labeled by network. */
export function ExplorerLink({
  network,
  txRef,
  children,
  className,
}: {
  network: Network;
  txRef: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const explorer = EXPLORERS[network];
  return (
    <a
      href={explorer.tx(txRef)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "group/lnk inline-flex items-center gap-1 font-mono text-[12px] text-ink-muted underline decoration-edge-strong underline-offset-4 transition-colors duration-100 hover:text-phosphor hover:decoration-phosphor/50",
        className,
      )}
      aria-label={`View transaction ${txRef} on ${explorer.label}`}
    >
      {children ?? txRef}
      <ArrowUpRight
        className="size-3 opacity-60 transition-transform duration-100 group-hover/lnk:-translate-y-px group-hover/lnk:translate-x-px"
        aria-hidden
      />
    </a>
  );
}

/** HashScan account link (Hedera account IDs like `0.0.654321`). */
export function AccountLink({
  network,
  accountId,
  className,
}: {
  network: Network;
  accountId: string;
  className?: string;
}) {
  const explorer = EXPLORERS[network];
  const href = explorer.account?.(accountId);
  if (!href) {
    return <span className={cn("font-mono text-[12px] text-ink-muted", className)}>{accountId}</span>;
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "font-mono text-[12px] text-ink-muted transition-colors duration-100 hover:text-phosphor",
        className,
      )}
    >
      {accountId}
    </a>
  );
}

const PNL_TONE = {
  positive: "text-phosphor",
  negative: "text-pruned",
  zero: "text-ink-muted",
} as const;

/** Signed, colored USDC value. Sign + color always agree (color-blind safe). */
export function PnlValue({
  micros,
  context = "detailed",
  className,
}: {
  micros: bigint | null | undefined;
  context?: "compact" | "detailed";
  className?: string;
}) {
  const text = formatUsdcSigned(micros, context);
  const tone =
    micros === null || micros === undefined || micros === 0n
      ? PNL_TONE.zero
      : micros > 0n
        ? PNL_TONE.positive
        : PNL_TONE.negative;
  return (
    <span className={cn("font-mono tabular-nums", tone, className)}>{text}</span>
  );
}
