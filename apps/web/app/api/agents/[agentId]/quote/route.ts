import { NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { resolveQuote } from "@/lib/server/resolve";

/**
 * x402 risk quote — real HTTP 402 passthrough from the live desk-server when
 * configured. Payment headers from the payer (payment-signature / x-payment)
 * are forwarded to the desk-server, and its payment headers
 * (payment-required / payment-response) are returned to the payer.
 * Settlement is never faked in either mode.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ agentId: string }> },
) {
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl);
  const { agentId } = await params;

  // Forward the payer's payment headers verbatim (x402 v2 uses
  // PAYMENT-SIGNATURE; some clients use X-PAYMENT).
  const paymentHeaders: Record<string, string> = {};
  for (const h of ["payment-signature", "x-payment"]) {
    const v = req.headers.get(h);
    if (v) paymentHeaders[h] = v;
  }

  const result = await resolveQuote(agentId, paymentHeaders);
  if (!result) {
    return NextResponse.json({ error: "agent_not_found_or_pruned", agentId }, { status: 404 });
  }
  const res = NextResponse.json(result.body, {
    status: result.status,
    headers: { "cache-control": "no-store", ...result.headers },
  });
  return res;
}
