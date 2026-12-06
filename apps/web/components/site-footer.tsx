import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";
import { resolveFleet } from "@/lib/server/resolve";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { href: "/floor", label: "Trading Floor" },
      { href: "/agents", label: "Fleet Directory" },
      { href: "/evolution", label: "Evolution Engine" },
      { href: "/protocol", label: "Protocol Architecture" },
      { href: "/status", label: "Function Status" },
    ],
  },
  {
    title: "Stack",
    links: [
      { href: "https://www.hedera.com/x402", label: "Hedera x402" },
      { href: "https://docs.ens.domains/ensv2/overview", label: "ENSv2" },
      { href: "https://docs.ens.domains/ensip/25/", label: "ENSIP-25" },
      { href: "https://developers.uniswap.org/docs/protocols/v4/guides/hooks/hook-deployment", label: "Uniswap v4 Hooks" },
    ],
  },
  {
    title: "Verify",
    links: [
      { href: "https://hashscan.io/testnet/dashboard", label: "HashScan (Testnet)" },
      { href: "https://sepolia.etherscan.io", label: "Sepolia Explorer" },
      { href: "https://docs.hedera.com/hedera/sdks-and-apis/hedera-api/consensus/submit-message", label: "HCS Docs" },
    ],
  },
] as const;

export async function SiteFooter() {
  const fleet = await resolveFleet();
  return (
    <footer className="border-t border-edge bg-base">
      <div className="mx-auto w-full max-w-7xl px-4 py-12 md:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid size-7 place-items-center rounded-md border border-edge-strong bg-surface text-phosphor">
                <LogoMark className="size-4" />
              </span>
              <span className="font-display text-[15px] font-semibold tracking-tight">
                darwindesk<span className="text-phosphor">.eth</span>
              </span>
            </div>
            <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-ink-muted">
              An evolutionary fleet of self-funding DeFi agents. Earn real counterparty revenue,
              pay your own inference, or get pruned from the namespace.
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-edge bg-surface px-3 py-1 font-mono text-[11px] text-ink-muted">
              <span className="pulse-dot size-1.5 rounded-full bg-phosphor text-phosphor" aria-hidden />
              Fleet feed · epoch {fleet.epoch} · {fleet.source === "desk-server" ? "live" : "engine snapshot"}
            </p>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                {col.title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-[13px] text-ink-muted transition-colors duration-100 hover:text-ink"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-edge pt-6 text-[11px] text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 DarwinDesk.</p>
          <p className="font-mono">
            Every fleet transaction resolves to its explorer page — HashScan or Etherscan.
          </p>
        </div>
      </div>
    </footer>
  );
}
