"use client";

import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { WalletButton } from "@/components/wallet/wallet-button";

const NAV = [
  { href: "/floor", label: "Trading Floor" },
  { href: "/agents", label: "Fleet" },
  { href: "/evolution", label: "Evolution" },
  { href: "/protocol", label: "Protocol" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // null = still checking. "Fleet live" only when the event feed is really connected to a topic.
  const [feedLive, setFeedLive] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/fleet")
      .then((r) => r.json())
      .then((d: { source?: string }) => setFeedLive(d.source === "desk-server" || d.source === "mirror"))
      .catch(() => setFeedLive(false));
  }, []);

  // Close the mobile menu when a navigation happens.
  // (Link onClick handlers below handle it; Escape handled in a separate effect.)

  // Escape closes the mobile menu.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isActive = (href: string) =>
    href === "/agents" ? pathname.startsWith("/agents") : pathname === href;

  return (
    <header className="sticky top-0 z-50 border-b border-edge bg-base/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-6 px-4 md:px-6 lg:px-8">
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-md"
          aria-label="DarwinDesk home"
        >
          <span className="grid size-7 place-items-center rounded-md border border-edge-strong bg-surface text-phosphor transition-colors duration-100 group-hover:border-phosphor/50">
            <LogoMark className="size-4" />
          </span>
          <span className="font-display text-[15px] font-semibold tracking-tight">
            darwindesk<span className="text-phosphor">.eth</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="ml-2 hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`rounded-md px-3 py-2 text-[13px] transition-colors duration-100 ${
                isActive(item.href)
                  ? "bg-surface text-ink"
                  : "text-ink-muted hover:bg-surface hover:text-ink"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <WalletButton />
          <span className="hidden items-center gap-2 rounded-full border border-edge bg-surface px-3 py-1 text-[11px] font-medium text-ink-muted lg:inline-flex">
            <span
              className={`size-1.5 rounded-full ${feedLive ? "pulse-dot bg-phosphor text-phosphor" : "bg-ink-muted"}`}
              aria-hidden
            />
            {feedLive === null ? "Checking feed" : feedLive ? "Fleet live" : "Feed not connected"}
          </span>
          <Link
            href="/floor"
            className="hidden rounded-md bg-phosphor px-4 py-2 text-[13px] font-semibold text-[#052012] transition-[filter,transform] duration-100 hover:brightness-110 active:translate-y-px sm:inline-flex"
          >
            Open Trading Floor
          </Link>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-md text-ink-muted transition-colors duration-100 hover:bg-surface hover:text-ink md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="mobile-nav"
          aria-label="Primary mobile"
          className="border-t border-edge bg-base px-4 pb-4 pt-2 md:hidden"
        >
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={`block rounded-md px-3 py-3 text-sm ${
                isActive(item.href) ? "bg-surface text-ink" : "text-ink-muted"
              }`}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/floor"
            onClick={() => setOpen(false)}
            className="mt-2 block rounded-md bg-phosphor px-3 py-3 text-center text-sm font-semibold text-[#052012]"
          >
            Open Trading Floor
          </Link>
        </nav>
      )}
    </header>
  );
}
