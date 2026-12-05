import type { SVGProps } from "react";

/**
 * DarwinDesk brand mark — a weaving double helix (two sine strands, phase +π,
 * with rungs at the outer bulges). Single source of truth for the mark across
 * header, footer, error views and OG artwork. Matches public/mark.svg and
 * app/icon.svg (favicon).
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
      <path
        d="M12 1.5 C5 4, 5 10, 12 12 C19 14, 19 20, 12 22.5"
        stroke="#3BF08B"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M12 1.5 C19 4, 19 10, 12 12 C5 14, 5 20, 12 22.5"
        stroke="#E6F1E8"
        strokeWidth="2.1"
        strokeLinecap="round"
        opacity="0.6"
      />
      <path d="M7.4 6.9 H16.6" stroke="#E6F1E8" strokeWidth="1.5" strokeLinecap="round" opacity="0.75" />
      <path d="M7.4 17.1 H16.6" stroke="#E6F1E8" strokeWidth="1.5" strokeLinecap="round" opacity="0.75" />
    </svg>
  );
}
