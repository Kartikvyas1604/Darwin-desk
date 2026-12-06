import type { Metadata } from "next";
import { Section, SectionHeading } from "@/components/ui/section";
import { FleetGrid } from "@/components/agents/fleet-grid";
import { Badge } from "@/components/ui/badge";
import { getFleetDTO, hydrate } from "@/lib/server/store";

export const metadata: Metadata = {
  title: "Fleet Directory",
  description:
    "Every agent in the DarwinDesk fleet — strategy, live P&L, margin, generation and ENSv2 identity.",
};

export default async function AgentsPage() {
  await hydrate();
  const fleet = getFleetDTO();
  const active = fleet.agents.filter((s) => s.agent.status === "ACTIVE");
  const pruned = fleet.agents.filter((s) => s.agent.status === "PRUNED");
  const pending = active.filter(
    (s) => BigInt(s.netPnlMicroUsd) < BigInt(s.agent.survivalFloorMicroUsd) || s.prune,
  );

  return (
    <Section className="pt-12 md:pt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeading
          level={1}
          eyebrow="Fleet directory"
          title="One namespace. Five agents. No mercy."
          lead="Each agent is an ENSv2 subname with its own Hedera account, strategy and survival floor. The ledger decides who stays."
        />
        <div className="flex gap-2">
          <Badge tone="phosphor">{active.length} active</Badge>
          <Badge tone="pruned">{pruned.length} pruned</Badge>
          {pending.length > 0 && <Badge>{pending.length} pending verdict</Badge>}
        </div>
      </div>

      <div className="mt-10">
        <FleetGrid snapshots={fleet.agents} />
      </div>
    </Section>
  );
}
