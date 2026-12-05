import { NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { storeHealth } from "@/lib/server/store";

export async function GET(req: Request) {
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl);


  return NextResponse.json(storeHealth());
}
