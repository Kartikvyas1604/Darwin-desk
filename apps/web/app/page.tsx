import { Suspense } from "react";
import { Hero } from "@/components/landing/hero";
import { Pains } from "@/components/landing/pains";
import { Pillars } from "@/components/landing/pillars";
import { EvolutionLoop } from "@/components/landing/evolution-loop";
import { Guardrail } from "@/components/landing/guardrail";
import { CtaBanner } from "@/components/landing/cta-banner";

export default function Home() {
  return (
    <>
      <Suspense fallback={<div className="mx-auto min-h-[70svh] w-full max-w-7xl px-4 py-16"><div className="h-8 w-56 animate-pulse rounded bg-surface" /><div className="mt-6 h-24 animate-pulse rounded-lg bg-surface" /></div>}>
        <Hero />
      </Suspense>
      <Pains />
      <Pillars />
      <Suspense fallback={<div className="mx-auto min-h-96 w-full max-w-7xl px-4 py-16"><div className="h-8 w-64 animate-pulse rounded bg-surface" /></div>}>
        <EvolutionLoop />
      </Suspense>
      <Guardrail />
      <CtaBanner />
    </>
  );
}
