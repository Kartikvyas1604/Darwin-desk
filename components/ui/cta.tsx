import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Real <a>/<button> primitives — never div onClick. Shared state system:
 * resting → hover (bg shift, 100ms) → pressed (translate-y-px) → focus ring
 * (global) → disabled (opacity-50, pointer-events-none).
 */

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap transition-colors duration-100 active:translate-y-px disabled:pointer-events-none disabled:opacity-50";

const VARIANTS = {
  primary:
    "bg-phosphor text-[#052012] font-semibold hover:brightness-110",
  ghost:
    "border border-edge-strong bg-surface text-ink hover:border-phosphor/50 hover:text-phosphor",
  outline:
    "border border-edge bg-transparent text-ink-muted hover:border-edge-strong hover:text-ink",
} as const;

const SIZES = {
  sm: "h-9 px-3.5 text-[13px] max-md:h-10",
  md: "h-10 px-5 text-sm",
  lg: "h-12 px-6 text-[15px]",
} as const;

type Variant = keyof typeof VARIANTS;
type Size = keyof typeof SIZES;

export function CtaLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  ...rest
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const external = href.startsWith("http");
  if (external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(BASE, VARIANTS[variant], SIZES[size], className)}
        {...rest}
      >
        {children}
      </a>
    );
  }
  return (
    <Link
      href={href}
      className={cn(BASE, VARIANTS[variant], SIZES[size], className)}
      {...rest}
    >
      {children}
    </Link>
  );
}

export function CtaButton({
  variant = "primary",
  size = "md",
  className,
  children,
  ...rest
}: {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn(BASE, VARIANTS[variant], SIZES[size], className)}
      {...rest}
    >
      {children}
    </button>
  );
}
