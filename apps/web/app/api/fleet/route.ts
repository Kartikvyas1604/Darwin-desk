import { NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { getFleetDTO, hydrate } from "@/lib/server/store";

export async function GET(req: Request) {
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl);


  await hydrate();
  return NextResponse.json(getFleetDTO(), {
    headers: { "cache-control": "no-store" },
  });
}
