import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Instrument panel — flat surface, 1px border, optional header row. */
export function Panel({
  title,
  kicker,
  actions,
  className,
  bodyClassName,
  children,
}: {
  title?: ReactNode;
  kicker?: ReactNode;
  actions?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("flex flex-col overflow-hidden rounded-lg border border-edge bg-surface", className)}>
      {(title || actions) && (
        <header className="flex min-h-11 items-center justify-between gap-3 border-b border-edge px-4 py-2">
          <div className="flex min-w-0 items-baseline gap-2.5">
            {kicker && (
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                {kicker}
              </span>
            )}
            {title && <h2 className="truncate text-[13px] font-medium text-ink">{title}</h2>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn("min-h-0 flex-1", bodyClassName)}>{children}</div>
    </section>
  );
}

export function PanelKpi({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("font-mono tabular-nums", className)}>{children}</div>
  );
}
