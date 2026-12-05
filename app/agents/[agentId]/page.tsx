import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Section } from "@/components/ui/section";
import { AgentDossier } from "@/components/agents/agent-dossier";
import { getAgentDossierDTO } from "@/lib/server/store";

export function generateStaticParams() {
  // Known roster names; unknown names fall through to notFound at request time.
  return [
    { agentId: "guard-01" },
    { agentId: "maker-02" },
    { agentId: "scout-03" },
    { agentId: "guard-04" },
    { agentId: "scout-04" },
  ];
}

export async function generateMetadata({
  params,
}: PageProps<"/agents/[agentId]">): Promise<Metadata> {
  const { agentId } = await params;
  const dossier = getAgentDossierDTO(agentId);
  if (!dossier) return { title: "Agent not found" };
  return {
    title: dossier.agent.ensName,
    description: `${dossier.agent.strategyType.replace("_", " ").toLowerCase()} agent dossier — epoch P&L, ENSv2 records, decision trace and x402 pricing.`,
  };
}

/**
 * The dossier content is wrapped in Suspense so navigation can stream an
 * instant shell while `params` resolves (Next 16 cacheComponents mode).
 */
export default function AgentPage({ params }: PageProps<"/agents/[agentId]">) {
  return (
    <Section className="pt-12 md:pt-16">
      <Suspense fallback={<DossierSkeleton />}>
        <AgentContent params={params} />
      </Suspense>
    </Section>
  );
}

async function AgentContent({ params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  const dossier = getAgentDossierDTO(agentId);
  if (!dossier) notFound();
  return <AgentDossier dossier={dossier} />;
}

function DossierSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading agent dossier">
      <div className="h-4 w-32 animate-pulse rounded bg-surface" />
      <div className="mt-5 h-40 animate-pulse rounded-lg bg-surface" />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="h-56 animate-pulse rounded-lg bg-surface" />
        <div className="h-56 animate-pulse rounded-lg bg-surface" />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-lg bg-surface" />
        <div className="h-64 animate-pulse rounded-lg bg-surface" />
      </div>
    </div>
  );
}
