"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";

const GenerationalHelix = dynamic(() => import("./generational-helix"), {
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

export function GenerationalHelixLazy({ className }: { className?: string }) {
  return (
    <CanvasBoundary
      fallback={
        <div className={className} aria-hidden="true">
          <div className="grid size-full place-items-center grid-texture opacity-60" />
        </div>
      }
    >
      <GenerationalHelix className={className} />
    </CanvasBoundary>
  );
}
