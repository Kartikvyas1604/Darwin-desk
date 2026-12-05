"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Flashes green/red for ~300ms when a numeric value changes direction, then
 * settles to neutral (never stuck color). Crypto polish rule: direction is
 * also carried by the sign, so color is redundant-safe.
 */
export function FlashValue({
  value,
  render,
  className,
}: {
  value: number;
  render: (v: number) => ReactNode;
  className?: string;
}) {
  const prev = useRef(value);
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (prev.current !== value) {
      const dir = value > prev.current ? "up" : "down";
      prev.current = value;
      setFlash(dir);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setFlash(null), 450);
    }
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [value]);

  return (
    <span
      className={cn(
        "transition-[text-shadow] duration-300",
        flash === "up" && "[text-shadow:0_0_14px_color-mix(in_oklab,var(--phosphor)_65%,transparent)]",
        flash === "down" && "[text-shadow:0_0_14px_color-mix(in_oklab,var(--pruned)_65%,transparent)]",
        className,
      )}
    >
      {render(value)}
    </span>
  );
}
