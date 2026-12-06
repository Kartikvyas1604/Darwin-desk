import { NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { resolveDossier } from "@/lib/server/resolve";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ agentId: string }> },
) {
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl);
  const { agentId } = await params;
  const dossier = await resolveDossier(agentId);
  if (!dossier) {
    return NextResponse.json({ error: "agent_not_found", agentId }, { status: 404 });
  }
  return NextResponse.json(dossier, { headers: { "cache-control": "no-store" } });
}
