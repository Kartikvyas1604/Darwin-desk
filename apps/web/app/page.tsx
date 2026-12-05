import { Hero } from "@/components/landing/hero";
import { Pains } from "@/components/landing/pains";
import { Pillars } from "@/components/landing/pillars";
import { EvolutionLoop } from "@/components/landing/evolution-loop";
import { Guardrail } from "@/components/landing/guardrail";
import { CtaBanner } from "@/components/landing/cta-banner";

export default function Home() {
  return (
    <>
      <Hero />
      <Pains />
      <Pillars />
      <EvolutionLoop />
      <Guardrail />
      <CtaBanner />
    </>
  );
}
