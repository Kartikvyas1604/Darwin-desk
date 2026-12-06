import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { runEvolution } from "@/lib/server/resolve";
import { runEpoch } from "@/lib/server/store";

/**
 * Evolution epoch trigger — proxied to the live desk-server (its
 * EvolutionController executes the real onchain prune/spawn) when
 * DESK_SERVER_URL is configured; the local deterministic verdict otherwise.
 * Both are admin-gated; the local run revalidates cached pages.
 */
export async function POST(req: Request) {
  const rl = rateLimit(req, 20);
  if (!rl.ok) return tooManyRequests(rl);
  const adminKey =
    req.headers.get("x-admin-key") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;

  const proxied = await runEvolution(adminKey, req.body ? true : false);
  if (proxied) {
    const status = proxied.status === 0 ? 503 : proxied.status;
    return NextResponse.json(proxied.body, { status });
  }

  const result = runEpoch(adminKey);
  if (!result.ok) {
    const status = result.reason === "admin_key_not_configured" ? 503 : 401;
    return NextResponse.json(
      {
        ok: false,
        error: result.reason,
        detail:
          result.reason === "admin_key_not_configured"
            ? "Set ADMIN_API_KEY in the environment to enable epoch runs."
            : "X-ADMIN-KEY header did not match ADMIN_API_KEY.",
      },
      { status },
    );
  }
  revalidatePath("/", "layout");
  return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
}
