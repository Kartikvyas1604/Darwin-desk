import type { Metadata } from "next";
import { TradingFloor } from "@/components/dashboard/trading-floor";

export const metadata: Metadata = {
  title: "Trading Floor",
  description:
    "Live evolutionary trading floor — fleet P&L ledger, ENSv2 subtree, HCS audit feed and Uniswap v4 guardrail verdicts.",
};

export default function FloorPage() {
  return <TradingFloor />;
}
