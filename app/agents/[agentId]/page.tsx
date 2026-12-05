import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Section } from "@/components/ui/section";
import { AgentDossier } from "@/components/agents/agent-dossier";
import {
  AGENT_BY_ID,
  DEMO_EPOCH,
  computeAgentSnapshot,
  generateLedger,
} from "@/lib/fleet";

export function generateStaticParams() {
  return [...AGENT_BY_ID.keys()].map((agentId) => ({ agentId }));
}

export async function generateMetadata({
  params,
}: PageProps<"/agents/[agentId]">): Promise<Metadata> {
  const { agentId } = await params;
  const agent = AGENT_BY_ID.get(agentId);
  if (!agent) return { title: "Agent not found" };
  return {
    title: agent.ensName,
    description: `${agent.strategyType.replace("_", " ").toLowerCase()} agent dossier — live P&L, ENSv2 records, decision trace and x402 pricing.`,
  };
}

export default async function AgentPage({ params }: PageProps<"/agents/[agentId]">) {
  const { agentId } = await params;
  const agent = AGENT_BY_ID.get(agentId);
  if (!agent) notFound();

  const ledger = generateLedger();
  // The engine computes per-epoch P&L; pruned agents are judged at the epoch
  // they were pruned in (their books stop there).
  const epoch = agent.prunedEpoch ?? DEMO_EPOCH;
  const snapshot = computeAgentSnapshot(agent, ledger, epoch);
  const events = ledger.filter((e) => e.agentId === agentId);

  return (
    <Section className="pt-12 md:pt-16">
      <AgentDossier agent={agent} snapshot={snapshot} events={events} epoch={epoch} />
    </Section>
  );
}
