import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type AgentStatus = "ACTIVE" | "PAUSED" | "PRUNED";
export type Network = "HEDERA_MAINNET" | "HEDERA_TESTNET" | "SEPOLIA" | "UNICHAIN_SEPOLIA";

const NETWORK_META: Record<Network, { label: string; className: string }> = {
  HEDERA_MAINNET: { label: "Hedera Mainnet", className: "border-phosphor/40 text-phosphor" },
  HEDERA_TESTNET: { label: "Hedera Testnet", className: "border-edge-strong text-ink-muted" },
  SEPOLIA: { label: "Sepolia", className: "border-evm/40 text-evm" },
  UNICHAIN_SEPOLIA: { label: "Unichain Sepolia", className: "border-evm/40 text-evm" },
};

export function NetworkBadge({ network, className }: { network: Network; className?: string }) {
  const meta = NETWORK_META[network];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border bg-transparent px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em]",
        meta.className,
        className,
      )}
    >
      <span className="size-1 rounded-full bg-current" aria-hidden />
      {meta.label}
    </span>
  );
}

const STATUS_META: Record<AgentStatus, { label: string; className: string; dot: string }> = {
  ACTIVE: { label: "Active", className: "border-phosphor/30 bg-phosphor-dim/60 text-phosphor", dot: "bg-phosphor" },
  PAUSED: { label: "Paused", className: "border-amber/30 bg-amber/10 text-amber", dot: "bg-amber" },
  PRUNED: { label: "Pruned", className: "border-pruned/30 bg-pruned/10 text-pruned", dot: "bg-pruned" },
};

export function StatusBadge({
  status,
  pulse = false,
  className,
}: {
  status: AgentStatus;
  pulse?: boolean;
  className?: string;
}) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em]",
        meta.className,
        className,
      )}
    >
      <span
        className={cn("size-1.5 rounded-full", meta.dot, pulse && status === "ACTIVE" && "pulse-dot")}
        aria-hidden
      />
      {meta.label}
    </span>
  );
}

const TONES = {
  neutral: "border-edge-strong text-ink-muted",
  phosphor: "border-phosphor/40 text-phosphor",
  pruned: "border-pruned/40 text-pruned",
  amber: "border-amber/40 text-amber",
  evm: "border-evm/40 text-evm",
} as const;

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em]",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
