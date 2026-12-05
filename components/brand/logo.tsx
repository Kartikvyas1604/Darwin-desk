import type { SVGProps } from "react";

/**
 * DarwinDesk brand mark — a double helix in phosphor green. Single source of
 * truth for the mark across header, footer, error views and OG artwork.
 * Matches public/mark.svg and app/icon.svg (favicon).
 */
export function LogoMark({ className, ...rest }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      role="img"
      aria-label="DarwinDesk mark"
      className={className}
      {...rest}
    >
      <path d="M6 2 C16 8, 8 16, 18 22" stroke="#3BF08B" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M18 2 C8 8, 16 16, 6 22" stroke="#E6F1E8" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
      <path d="M9.6 6.4 H14.4" stroke="#E6F1E8" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
      <path d="M8.2 12 H15.8" stroke="#E6F1E8" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
      <path d="M9.6 17.6 H14.4" stroke="#E6F1E8" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}
