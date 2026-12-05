import type { Metadata } from "next";
import { StatusPanel } from "@/components/status/status-panel";

export const metadata: Metadata = {
  title: "Function status",
  description: "Live backend function matrix — engine, snapshot integrity, quote flow, admin gate, onchain reads, mirror feed.",
};

export default function StatusPage() {
  return <StatusPanel />;
}
