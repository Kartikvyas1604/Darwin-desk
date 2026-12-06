import { NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { resolveQuote } from "@/lib/server/resolve";

/**
 * x402 risk quote — real HTTP 402 passthrough from the live desk-server when
 * configured (settlement via its Blocky402 facilitator); local requirements
 * otherwise. Settlement is never faked in either mode.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ agentId: string }> },
) {
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl);
  const { agentId } = await params;
  const result = await resolveQuote(agentId);
  if (!result) {
    return NextResponse.json({ error: "agent_not_found_or_pruned", agentId }, { status: 404 });
  }
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { "cache-control": "no-store" },
  });
}
