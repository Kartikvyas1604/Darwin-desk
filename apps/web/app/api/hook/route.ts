import { NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { readHookStatus } from "@/lib/server/hook";
import { resolveFleet } from "@/lib/server/resolve";

/**
 * Real onchain guardrail status: the deployed AgentGuardHook v2's owner,
 * breaker parameters, and per-agent policies — read via public RPC. No keys,
 * no simulation; if RPC is down the response says so. Agents come from
 * resolveFleet() (desk-server mode or engine-fallback) so freshly spawned
 * children appear in the Guardrail tab.
 */
export async function GET(req: Request) {
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl);
  const fleet = await resolveFleet();
  const agents = fleet.agents.map((s) => ({
    agentId: s.agent.agentId,
    ensName: s.agent.ensName,
    hederaAccountId: s.agent.hederaAccountId,
    evmAddress: s.agent.evmAddress as `0x${string}`,
    strategyType: s.agent.strategyType,
    status: s.agent.status,
    maxSwapMicroUsd: BigInt(s.agent.maxSwapMicroUsd),
    x402QuotePriceMicroUsd: BigInt(s.agent.x402QuotePriceMicroUsd),
    survivalFloorMicroUsd: BigInt(s.agent.survivalFloorMicroUsd),
    generation: s.agent.generation,
  }));
  const status = await readHookStatus(agents);
  return NextResponse.json(status, { headers: { "cache-control": "no-store" } });
}
