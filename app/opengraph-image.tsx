import { ImageResponse } from "next/og";

export const alt = "DarwinDesk — Survival of the profitable";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#070b09",
          backgroundImage:
            "linear-gradient(to right, rgba(230,241,232,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(230,241,232,0.05) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          padding: 72,
          color: "#e6f1e8",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <svg
            width="52"
            height="52"
            viewBox="0 0 24 24"
            fill="none"
            style={{ border: "1px solid #2a3d2f", borderRadius: 12, backgroundColor: "#0b110d" }}
          >
            <path d="M6 2 C16 8, 8 16, 18 22" stroke="#3bf08b" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M18 2 C8 8, 16 16, 6 22" stroke="#e6f1e8" strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
            <path d="M9.6 6.4 H14.4" stroke="#e6f1e8" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
            <path d="M8.2 12 H15.8" stroke="#e6f1e8" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
            <path d="M9.6 17.6 H14.4" stroke="#e6f1e8" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
          </svg>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 600 }}>
            darwindesk<span style={{ color: "#3bf08b" }}>.eth</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 88, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.05 }}>
            Survival of
          </div>
          <div style={{ display: "flex", fontSize: 88, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.05 }}>
            the <span style={{ color: "#3bf08b" }}>profitable</span>.
          </div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 26, color: "#9ab4a2", maxWidth: 900 }}>
            Self-funding DeFi agents on Hedera x402 + ENSv2 + Uniswap v4 — earn, log, prune, spawn.
          </div>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {["HEDERA X402", "ENSV2 · ENSIP-25", "UNISWAP V4 HOOK", "HCS LEDGER"].map((tag) => (
            <div
              key={tag}
              style={{
                display: "flex",
                padding: "10px 20px",
                border: "1px solid #1d2a21",
                borderRadius: 999,
                fontSize: 18,
                letterSpacing: "0.1em",
                color: "#9ab4a2",
              }}
            >
              {tag}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
