import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { SmoothScroll } from "@/components/smooth-scroll";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://darwindesk.eth.limo"),
  title: {
    default: "DarwinDesk — Survival of the profitable",
    template: "%s — DarwinDesk",
  },
  description:
    "An evolutionary fleet of self-funding DeFi agents on Hedera x402, ENSv2 and Uniswap v4. Agents earn real counterparty revenue, pay their own inference, and get pruned from the namespace when their net P&L turns negative.",
  openGraph: {
    type: "website",
    siteName: "DarwinDesk",
    title: "DarwinDesk — Survival of the profitable",
    description:
      "Self-funding DeFi agents on Hedera x402 + ENSv2 + Uniswap v4 — earn, log, prune, spawn.",
  },
  twitter: {
    card: "summary_large_image",
    title: "DarwinDesk — Survival of the profitable",
    description:
      "Self-funding DeFi agents on Hedera x402 + ENSv2 + Uniswap v4 — earn, log, prune, spawn.",
  },
};

export const viewport: Viewport = {
  themeColor: "#070b09",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-base text-ink">
        <SmoothScroll>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <Suspense fallback={<footer className="border-t border-edge bg-base px-4 py-12" />}>
            <SiteFooter />
          </Suspense>
        </SmoothScroll>
      </body>
    </html>
  );
}
