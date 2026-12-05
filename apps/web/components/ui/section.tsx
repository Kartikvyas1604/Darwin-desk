import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Section({
  className,
  id,
  children,
}: {
  className?: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cn("mx-auto w-full max-w-7xl px-4 py-16 md:px-6 md:py-24 lg:px-8", className)}>
      {children}
    </section>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-phosphor",
        className,
      )}
    >
      <span className="inline-block h-px w-6 bg-phosphor/60" aria-hidden />
      {children}
    </p>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  lead,
  align = "left",
  level = 2,
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  lead?: ReactNode;
  align?: "left" | "center";
  level?: 1 | 2;
  className?: string;
}) {
  const Heading = (level === 1 ? "h1" : "h2") as "h1" | "h2";
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && (
        <Eyebrow className={align === "center" ? "justify-center" : undefined}>{eyebrow}</Eyebrow>
      )}
      <Heading className="mt-4 font-display text-3xl font-semibold leading-[1.08] tracking-[-0.02em] md:text-4xl lg:text-[44px]">
        {title}
      </Heading>
      {lead && (
        <p className="mt-4 text-[15px] leading-relaxed text-ink-muted md:text-base">{lead}</p>
      )}
    </div>
  );
}
