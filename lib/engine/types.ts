/**
 * Core fleet domain types — mirrored from Contracts/packages/shared/src/types.ts
 * (the source of truth for the Solidity/backend side). Extra fields below the
 * base interface are presentation-only and never enter the P&L math or the
 * canonical snapshot hash.
 */

export type StrategyType = "LIQUIDATION_GUARD" | "VOLATILITY_MAKER" | "SIGNAL_SCOUT";
export type AgentStatus = "ACTIVE" | "PAUSED" | "PRUNED";

/** Matches Contracts/packages/shared/src/types.ts AgentState exactly. */
export interface CoreAgent {
  agentId: string;
  ensName: string;
  hederaAccountId: string;
  evmAddress: `0x${string}`;
  strategyType: StrategyType;
  status: AgentStatus;
  maxSwapMicroUsd: bigint;
  x402QuotePriceMicroUsd: bigint;
  survivalFloorMicroUsd: bigint;
  generation: number;
}

export type HcsEventKind =
  | "REVENUE_X402"
  | "REVENUE_DEFI"
  | "COST_INFERENCE"
  | "COST_GAS"
  | "DECISION"
  | "EVOLUTION_PRUNE"
  | "EVOLUTION_SPAWN";

/** Matches Contracts/packages/shared/src/types.ts HcsLedgerEvent exactly. */
export interface HcsLedgerEvent {
  v: 1;
  ts: number;
  epoch: number;
  agentId: string;
  kind: HcsEventKind;
  amountMicroUsd: string;
  counterparty: string;
  txRef: string;
  reasonHash: string;
}

export interface SpawnDecision {
  parentAgentId: string;
  generation: number;
  strategyType: StrategyType;
  x402QuotePriceMicroUsd: bigint;
  maxSwapMicroUsd: bigint;
}

/** Server-side enrichment for the UI (HCS sequence number, decision note, network). */
export interface StoreEvent extends HcsLedgerEvent {
  seq: number;
  note: string;
  txNetwork: "HEDERA_MAINNET" | "HEDERA_TESTNET" | "SEPOLIA" | "UNICHAIN_SEPOLIA";
}

/** Presentation extras that ride along with core agents. */
export interface StoreAgent extends CoreAgent {
  spawnedEpoch: number;
  prunedEpoch?: number;
  parent: string;
}
