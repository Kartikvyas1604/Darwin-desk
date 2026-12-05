import { NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { readHookStatus } from "@/lib/server/hook";
import { ensureAgentsForHookRead } from "@/lib/server/store";

/**
 * Real onchain guardrail status: the deployed AgentGuardHook v2's owner,
 * breaker parameters, and per-agent policies — read via public RPC. No keys,
 * no simulation; if RPC is down the response says so.
 */
export async function GET(req: Request) {
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl);


  const agents = ensureAgentsForHookRead();
  const status = await readHookStatus(agents);
  return NextResponse.json(status, { headers: { "cache-control": "no-store" } });
}
