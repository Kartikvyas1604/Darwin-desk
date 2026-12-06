import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Section } from "@/components/ui/section";
import { AgentDossier } from "@/components/agents/agent-dossier";
import { resolveDossier } from "@/lib/server/resolve";
import { resolveAgentEns } from "@/lib/server/ens";

export function generateStaticParams() {
  // Known roster names; unknown names (freshly spawned children) resolve at
  // request time via resolveDossier and render live — only truly unknown
  // names 404.
  return [
    { agentId: "guard-01" },
    { agentId: "maker-02" },
    { agentId: "scout-03" },
  ];
}

export async function generateMetadata({
  params,
}: PageProps<"/agents/[agentId]">): Promise<Metadata> {
  const { agentId } = await params;
  const dossier = await resolveDossier(agentId);
  if (!dossier) return { title: "Agent not found" };
  return {
    title: dossier.agent.ensName,
    description: `${dossier.agent.strategyType.replace("_", " ").toLowerCase()} agent dossier — epoch P&L, ENSv2 records, decision trace and x402 pricing.`,
  };
}

// Blocking route: the dossier is small and fully server-rendered, so awaiting
// params directly is correct — it also gives unknown names a real HTTP 404
// (notFound()) instead of a streamed 200 shell.
export const instant = false;

export default async function AgentPage({ params }: PageProps<"/agents/[agentId]">) {
  const { agentId } = await params;
  // resolveDossier (NOT the local store): serves the desk-server's live books
  // when DESK_SERVER_URL is configured, so freshly spawned children render
  // instead of 404 (judge-caught bypass).
  const dossier = await resolveDossier(agentId);
  if (!dossier) notFound();
  const ens = await resolveAgentEns(dossier.agent.ensName);

  return (
    <Section className="pt-12 md:pt-16">
      <AgentDossier dossier={dossier} ens={ens} />
    </Section>
  );
}
