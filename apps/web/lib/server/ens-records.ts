import "server-only";
import type { CoreAgent } from "@/lib/engine/types";

/**
 * Declared ENS text records for a registry agent. The LIVE values come from
 * the desk-server's ENSv2 registry resolution (resolveDossier); these are the
 * registry-declared records the operator committed in fleet config, served by
 * the engine-fallback mode.
 */
export function ensRecordsFor(agent: {
  agentId: string;
  ensName: string;
  evmAddress: string;
  strategyType: string;
  generation: number;
  x402QuotePriceMicroUsd: bigint;
}) {
  const priceUsd = Number(agent.x402QuotePriceMicroUsd) / 1_000_000;
  return [
    `agent-registration[erc7930:interops][${agent.agentId}] = "1"`,
    `agent-context = "strategy:${agent.strategyType.toLowerCase()};gen:${agent.generation}"`,
    `agent-endpoint[mcp] = "https://mcp.darwindesk.example/${agent.agentId}"`,
    `x402-price = "$${priceUsd}"; asset = "HBAR"`,
  ];
}
