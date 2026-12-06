import { NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { resolveFleet } from "@/lib/server/resolve";

/**
 * Fleet snapshot — proxied from the live desk-server when DESK_SERVER_URL is
 * configured; otherwise the local deterministic engine serves zero books and
 * labels itself engine-fallback. No fabricated data in either mode.
 */
export async function GET(req: Request) {
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl);
  const fleet = await resolveFleet();
  return NextResponse.json(fleet, { headers: { "cache-control": "no-store" } });
}
