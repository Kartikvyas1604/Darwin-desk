import { NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { resolveFleet } from "@/lib/server/resolve";

export async function GET(req: Request) {
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl);
  const fleet = await resolveFleet();
  return NextResponse.json({
    ok: true,
    epoch: fleet.epoch,
    source: fleet.source,
    topicId: fleet.topicId,
    mirrorConfigured: fleet.mirrorConfigured,
    activeAgents: fleet.agents.filter((a) => a.agent.status === "ACTIVE").length,
  });
}
