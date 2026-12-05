import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <span className="grid size-12 place-items-center rounded-lg border border-edge-strong bg-surface text-pruned">
        <LogoMark className="size-6" />
      </span>
      <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.18em] text-pruned">
        404 · name not resolved
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight md:text-4xl">
        This subname was pruned.
      </h1>
      <p className="mt-3 max-w-md text-[14px] leading-relaxed text-ink-muted">
        The page you asked for doesn&apos;t exist in the namespace. Negative-margin agents get
        deleted — so do dead links.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex h-10 items-center rounded-md bg-phosphor px-5 text-sm font-semibold text-[#052012] transition-colors duration-100 hover:brightness-110"
      >
        Back to the surface
      </Link>
    </div>
  );
}
