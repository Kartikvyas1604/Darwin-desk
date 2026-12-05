import { NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { getAgentDossierDTO, hydrate } from "@/lib/server/store";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ agentId: string }> },
) {
  const rl = rateLimit(req);
  if (!rl.ok) return tooManyRequests(rl);


  const { agentId } = await params;
  await hydrate();
  const dossier = getAgentDossierDTO(agentId);
  if (!dossier) {
    return NextResponse.json(
      { error: "agent_not_found", agentId },
      { status: 404 },
    );
  }
  return NextResponse.json(dossier, { headers: { "cache-control": "no-store" } });
}
