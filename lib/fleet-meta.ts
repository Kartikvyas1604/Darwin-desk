/**
 * Presentation-only constants shared by client and server components.
 * No fleet data lives here — data comes from the server store / API.
 */
import type { StrategyType } from "@/lib/engine/types";

export const STRATEGY_META: Record<
  StrategyType,
  { label: string; short: string; blurb: string }
> = {
  LIQUIDATION_GUARD: {
    label: "Liquidation Guard",
    short: "GUARD",
    blurb:
      "Watches Hedera lending pools for liquidation distance and sells protective risk quotes to leveraged agents over x402.",
  },
  VOLATILITY_MAKER: {
    label: "Volatility Maker",
    short: "MAKER",
    blurb:
      "Runs guarded rebalances through the Uniswap v4 AgentGuardHook when realized volatility drifts out of its band.",
  },
  SIGNAL_SCOUT: {
    label: "Signal Scout",
    short: "SCOUT",
    blurb:
      "Scans mempool and oracle feeds for pre-trade signals, selling stateless HTTP 402 quotes with zero signup.",
  },
};

/**
 * AgentGuardHook v2 policy — mirrors the deployed hook
 * (Contracts/contracts/contracts/AgentGuardHook.sol) and its deploy defaults.
 */
export const HOOK_POLICY = {
  hookAddress: "0x3c97Eb5260c84bcaE81C2fAbc661D32668cA40C0",
  hookAddressV1: "0xaf00B3f764BadAF3DB85F3A7CEc553fB5C29C0c0",
  chain: "sepolia" as const,
  maxSwapMicroUsd: 50_000_000n,
  dailyLimitMicroUsd: 200_000_000n,
  maxTickDeltaPerWindow: 200,
  volatilityWindowSec: 300,
  maxSignatureValidity: 300,
} as const;

export const MAX_FLEET_SIZE = 5;
export const SURVIVAL_FLOOR_MICRO_USD = -500_000n;

export type AgentStatus = "ACTIVE" | "PAUSED" | "PRUNED";
export type Network = "HEDERA_MAINNET" | "HEDERA_TESTNET" | "SEPOLIA" | "UNICHAIN_SEPOLIA";
export type Strategy = StrategyType;
