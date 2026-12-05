import { NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { verifySwapAuth } from "@/lib/server/hook";

/**
 * Server-side verification of a wallet-signed EIP-712 SwapAuth — the same
 * check order AgentGuardHook v2 runs in beforeSwap: deadline ≤300s,
 * exact-input, signature recovery to the agent, nonce unused onchain, and
 * authorization. This is real crypto verification; no state is faked.
 */
export async function POST(req: Request) {
  const rl = rateLimit(req, 30);
  if (!rl.ok) return tooManyRequests(rl);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const payload = body as Record<string, string | boolean>;
  const required = ["agent", "router", "poolId", "amountSpecified", "nonce", "deadline", "signature"] as const;
  for (const field of required) {
    if (typeof payload[field] !== "string" || (payload[field] as string).length === 0) {
      return NextResponse.json({ error: "missing_field", field }, { status: 400 });
    }
  }
  if (!/^0x[0-9a-fA-F]{130}$/.test(payload.signature as string)) {
    return NextResponse.json({ error: "bad_signature_format" }, { status: 400 });
  }

  const result = await verifySwapAuth({
    agent: payload.agent as string,
    router: payload.router as string,
    poolId: payload.poolId as string,
    zeroForOne: payload.zeroForOne === true,
    amountSpecified: payload.amountSpecified as string,
    sqrtPriceLimitX96: (payload.sqrtPriceLimitX96 as string) ?? "4295128740",
    nonce: payload.nonce as string,
    deadline: payload.deadline as string,
    signature: payload.signature as string,
  });
  return NextResponse.json(result, { status: result.valid ? 200 : 422, headers: { "cache-control": "no-store" } });
}
