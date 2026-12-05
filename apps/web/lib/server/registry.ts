import "server-only";
import type { StoreAgent, StrategyType } from "@/lib/engine/types";
import configJson from "../../fleet.config.json";

interface RegistryAgent {
  agentId: string;
  ensName: string;
  hederaAccountId: string;
  evmAddress: string;
  strategyType: string;
  maxSwapMicroUsd: string;
  x402QuotePriceMicroUsd: string;
  survivalFloorMicroUsd: string;
  generation: number;
  spawnedEpoch: number;
  parent: string;
}

const STRATEGIES = new Set(["LIQUIDATION_GUARD", "VOLATILITY_MAKER", "SIGNAL_SCOUT"]);

function validate(entry: RegistryAgent, index: number): RegistryAgent {
  const id = `agents[${index}]`;
  if (!/^[a-z0-9-]{1,16}$/.test(entry.agentId)) throw new Error(`${id}: bad agentId`);
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(entry.ensName)) throw new Error(`${id}: bad ensName`);
  if (!/^0\.0\.\d+$/.test(entry.hederaAccountId)) throw new Error(`${id}: bad hederaAccountId`);
  if (!/^0x[0-9a-fA-F]{40}$/.test(entry.evmAddress)) throw new Error(`${id}: bad evmAddress`);
  if (!STRATEGIES.has(entry.strategyType)) throw new Error(`${id}: unknown strategyType`);
  for (const field of ["maxSwapMicroUsd", "x402QuotePriceMicroUsd", "survivalFloorMicroUsd"] as const) {
    if (!/^-?\d+$/.test(entry[field])) throw new Error(`${id}: ${field} must be an integer string`);
  }
  if (!Number.isInteger(entry.generation) || entry.generation < 1) throw new Error(`${id}: bad generation`);
  if (!Number.isInteger(entry.spawnedEpoch) || entry.spawnedEpoch < 1) throw new Error(`${id}: bad spawnedEpoch`);
  return entry;
}

function fromEnv(): RegistryAgent[] {
  const raw = process.env.FLEET_AGENTS_JSON;
  if (!raw) return [];
  const parsed = JSON.parse(raw) as RegistryAgent[];
  if (!Array.isArray(parsed)) throw new Error("FLEET_AGENTS_JSON must be an array");
  return parsed.map(validate);
}

/**
 * Operator fleet registry — the declared fleet the backend serves.
 * `FLEET_AGENTS_JSON` env overrides `fleet.config.json`. This is configuration,
 * not demo data: it is how a real deployment declares its agents.
 */
export function loadRegistry(): StoreAgent[] {
  let entries: RegistryAgent[];
  try {
    entries = fromEnv();
  } catch (err) {
    throw new Error(`FLEET_AGENTS_JSON is invalid: ${(err as Error).message}`);
  }
  if (entries.length === 0) {
    const config = configJson as { agents: RegistryAgent[] };
    entries = config.agents.map(validate);
  }
  return entries.map((e) => ({
    agentId: e.agentId,
    ensName: e.ensName,
    hederaAccountId: e.hederaAccountId,
    evmAddress: e.evmAddress.toLowerCase() as `0x${string}`,
    strategyType: e.strategyType as StrategyType,
    status: "ACTIVE" as const,
    maxSwapMicroUsd: BigInt(e.maxSwapMicroUsd),
    x402QuotePriceMicroUsd: BigInt(e.x402QuotePriceMicroUsd),
    survivalFloorMicroUsd: BigInt(e.survivalFloorMicroUsd),
    generation: e.generation,
    spawnedEpoch: e.spawnedEpoch,
    parent: e.parent,
  }));
}
