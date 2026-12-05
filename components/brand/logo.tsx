import type { SVGProps } from "react";

/**
 * DarwinDesk brand mark — a cropped double helix: two sine strands weaving
 * past each other (phase +π) with a tapered ladder of rungs. The strands run
 * off the top and bottom edges so no endpoints are visible; the viewBox edge
 * crops the stroke caps. Single source of truth in-product; mirrors
 * public/mark.svg and app/icon.svg (favicon).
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
        d="M12 0 C22.7 0.2, 22.7 11.8, 12 12 C1.3 12.2, 1.3 23.8, 12 24"
        stroke="#3BF08B"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M12 0 C1.3 0.2, 1.3 11.8, 12 12 C22.7 12.2, 22.7 23.8, 12 24"
        stroke="#E6F1E8"
        strokeWidth="2.1"
        strokeLinecap="round"
        opacity="0.6"
      />
      <path d="M4 6 H20" stroke="#E6F1E8" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
      <path d="M5 9 H19" stroke="#E6F1E8" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
      <path d="M5 15 H19" stroke="#E6F1E8" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
      <path d="M4 18 H20" stroke="#E6F1E8" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}
