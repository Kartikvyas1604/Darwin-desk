import { NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { quoteRequirements } from "@/lib/server/store";

/**
 * x402 risk-quote endpoint (spec FR-03). Without a valid X-PAYMENT header it
 * returns HTTP 402 with standard payment-requirements JSON. With a payment
 * header, settlement is delegated to the configured Blocky402 facilitator —
 * if none is configured the endpoint says so instead of faking a receipt.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ agentId: string }> },
) {
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl);


  const { agentId } = await params;

  const requirements = quoteRequirements(agentId);
  if (!requirements) {
    return NextResponse.json(
      { error: "agent_not_found_or_pruned", agentId },
      { status: 404 },
    );
  }

  const payment = req.headers.get("x-payment");
  if (!payment) {
    return NextResponse.json(requirements, {
      status: 402,
      headers: { "cache-control": "no-store" },
    });
  }

  const facilitator = process.env.BLOCKY402_FACILITATOR_URL;
  if (!facilitator) {
    return NextResponse.json(
      {
        error: "facilitator_not_configured",
        detail:
          "Set BLOCKY402_FACILITATOR_URL to verify and settle the X-PAYMENT header. No settlement is faked.",
        requirements,
      },
      { status: 503 },
    );
  }

  // Settlement runs through the facilitator; without it we never pretend a
  // payment succeeded. The verify-and-settle call is adapter work (see
  // Contracts/packages/shared/src/adapters/IHederaAdapter.ts).
  return NextResponse.json(
    {
      error: "settlement_pending",
      detail: "Facilitator settlement adapter is not wired in this deployment yet.",
      requirements,
    },
    { status: 503 },
  );
}
