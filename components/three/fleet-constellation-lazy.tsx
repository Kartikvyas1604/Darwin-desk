"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";

/**
 * Client-side-only loader for the hero 3D scene. WebGL-unavailable browsers
 * get a static fallback gradient instead of a crash.
 */

const FleetConstellation = dynamic(() => import("./fleet-constellation"), {
  ssr: false,
  loading: () => null,
});

class CanvasBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

export function FleetConstellationLazy({ className }: { className?: string }) {
  return (
    <CanvasBoundary
      fallback={
        <div className={className} aria-hidden="true">
          <div className="grid size-full place-items-center grid-texture opacity-70">
            <div className="size-40 rounded-full bg-phosphor/10 blur-2xl" />
          </div>
        </div>
      }
    >
      <FleetConstellation className={className} />
    </CanvasBoundary>
  );
}
