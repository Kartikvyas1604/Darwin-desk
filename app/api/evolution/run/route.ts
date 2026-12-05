import { NextResponse } from "next/server";
import { runEpoch } from "@/lib/server/store";

/**
 * Evolution epoch trigger (spec FR-08). Requires the X-ADMIN-KEY header to
 * match ADMIN_API_KEY. The server computes the deterministic verdict and
 * applies it — prune sweeps, spawn mints — then returns the new state hash.
 * Rate limiting is handled at the proxy/deploy layer.
 */
export async function POST(req: Request) {
  const adminKey =
    req.headers.get("x-admin-key") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;

  const result = runEpoch(adminKey);
  if (!result.ok) {
    const status = result.reason === "admin_key_not_configured" ? 503 : 401;
    return NextResponse.json(
      {
        error: result.reason,
        detail:
          result.reason === "admin_key_not_configured"
            ? "Set ADMIN_API_KEY in the environment to enable epoch runs."
            : "X-ADMIN-KEY header did not match ADMIN_API_KEY.",
      },
      { status },
    );
  }
  return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
}
