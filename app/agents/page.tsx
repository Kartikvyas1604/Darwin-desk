import type { Metadata } from "next";
import { Section, SectionHeading } from "@/components/ui/section";
import { FleetGrid } from "@/components/agents/fleet-grid";
import { Badge } from "@/components/ui/badge";
import { computeFleetSnapshot, generateLedger } from "@/lib/fleet";

export const metadata: Metadata = {
  title: "Fleet Directory",
  description:
    "Every agent in the DarwinDesk fleet — strategy, live P&L, margin, generation and ENSv2 identity.",
};

export default function AgentsPage() {
  const snapshot = computeFleetSnapshot(generateLedger());

  return (
    <Section className="pt-12 md:pt-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeading
          eyebrow="Fleet directory"
          title="One namespace. Five agents. No mercy."
          lead="Each agent is an ENSv2 subname with its own Hedera account, strategy and survival floor. The ledger decides who stays."
        />
        <div className="flex gap-2">
          <Badge tone="phosphor">4 active</Badge>
          <Badge tone="pruned">1 pruned</Badge>
          <Badge>1 pending verdict</Badge>
        </div>
      </div>

      <div className="mt-10">
        <FleetGrid snapshots={snapshot.agents} />
      </div>
    </Section>
  );
}
