import { NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rate-limit";
import { getFleetDTO, hydrate, quoteRequirements, runEpoch } from "@/lib/server/store";
import { computeFleetSnapshot } from "@/lib/engine/pnl";
import type { CoreAgent } from "@/lib/engine/types";
import { readHookStatus } from "@/lib/server/hook";
import { mirrorConfigured } from "@/lib/server/store";

export async function GET(req: Request) {
  const rl = rateLimit(req, 30);
  if (!rl.ok) return tooManyRequests(rl);

  await hydrate();
  const fleet = getFleetDTO();
  const checks: { id: string; label: string; status: "pass" | "fail" | "warn"; detail: string }[] = [];
  const add = (id: string, label: string, status: "pass" | "fail" | "warn", detail: string) =>
    checks.push({ id, label, status, detail });

  // 1. Engine determinism — same events → same hash, twice.
  const agents: CoreAgent[] = fleet.agents.map((s) => ({
    agentId: s.agent.agentId,
    ensName: s.agent.ensName,
    hederaAccountId: s.agent.hederaAccountId,
    evmAddress: s.agent.evmAddress as `0x${string}`,
    strategyType: s.agent.strategyType,
    status: s.agent.status,
    maxSwapMicroUsd: BigInt(s.agent.maxSwapMicroUsd),
    x402QuotePriceMicroUsd: BigInt(s.agent.x402QuotePriceMicroUsd),
    survivalFloorMicroUsd: BigInt(s.agent.survivalFloorMicroUsd),
    generation: s.agent.generation,
  }));
  const run1 = computeFleetSnapshot({
    events: fleet.auditTrail.map((e) => ({
      v: 1 as const,
      ts: e.ts,
      epoch: e.epoch,
      agentId: e.agentId,
      kind: e.kind,
      amountMicroUsd: e.amountMicroUsd,
      counterparty: e.counterparty,
      txRef: e.txRef,
      reasonHash: `0x${"0".repeat(64)}`,
    })),
    agents,
    epoch: fleet.epoch,
    builderWallets: [],
  });
  const run2 = computeFleetSnapshot({
    events: fleet.auditTrail.map((e) => ({
      v: 1 as const,
      ts: e.ts,
      epoch: e.epoch,
      agentId: e.agentId,
      kind: e.kind,
      amountMicroUsd: e.amountMicroUsd,
      counterparty: e.counterparty,
      txRef: e.txRef,
      reasonHash: `0x${"0".repeat(64)}`,
    })),
    agents,
    epoch: fleet.epoch,
    builderWallets: [],
  });
  add(
    "engine-determinism",
    "P&L engine determinism (byte-identical snapshot)",
    run1.stateHash === run2.stateHash && /^0x[0-9a-f]{64}$/.test(run1.stateHash) ? "pass" : "fail",
    `state hash ${run1.stateHash.slice(0, 14)}…`,
  );

  // 2. Fleet API integrity — shape + integer-string money.
  const moneyOk =
    /^-?\d+$/.test(fleet.totals.netPnlMicroUsd) &&
    fleet.agents.every((s) => /^-?\d+$/.test(s.netPnlMicroUsd) && /^-?\d+$/.test(s.marginBps));
  add(
    "fleet-shape",
    "Fleet snapshot integrity (integer micro-USDC, bigint-free JSON)",
    moneyOk && Array.isArray(fleet.agents) ? "pass" : "fail",
    `${fleet.agents.length} agents · epoch ${fleet.epoch}`,
  );

  // 3. x402 quote — real 402 with payment requirements.
  const quote = quoteRequirements("guard-01");
  add(
    "quote-402",
    "x402 quote endpoint (HTTP 402 + payment requirements)",
    quote && quote.accepts[0] && BigInt(quote.accepts[0].maxAmountRequired) > 0n ? "pass" : "fail",
    quote ? `payTo ${quote.accepts[0].payTo} · ${(Number(BigInt(quote.accepts[0].maxAmountRequired)) / 1e6).toFixed(4)} ${quote.accepts[0].asset}` : "no requirements",
  );

  // 4. Evolution admin gate — refuses without a key (and without mutating).
  const gate = runEpoch(null);
  add(
    "evolution-gate",
    "Evolution epoch admin gate",
    !gate.ok ? "pass" : "fail",
    !gate.ok ? `refused: ${gate.reason}` : "unexpectedly ran",
  );

  // 5. Onchain hook reads — real RPC to AgentGuardHook v2.
  const hook = await readHookStatus(agents);
  add(
    "hook-rpc",
    "AgentGuardHook v2 onchain reads (public RPC)",
    hook.error ? "fail" : "pass",
    hook.error ?? `owner ${hook.owner.slice(0, 10)}… · breaker ${hook.maxTickDeltaPerWindow}/${hook.volatilityWindowSec}s · ${hook.agents.filter((a) => a.authorized).length}/${hook.agents.length} authorized`,
  );

  // 6. Mirror feed — informational: the event source itself.
  add(
    "mirror-feed",
    "HCS mirror event feed",
    mirrorConfigured() ? "pass" : "warn",
    mirrorConfigured()
      ? `topic ${process.env.HCS_TOPIC_ID}`
      : "not configured — fleet serves zero books until HEDERA_MIRROR_URL + HCS_TOPIC_ID are set",
  );

  const critical = checks.filter((c) => c.status !== "warn");
  const ok = critical.every((c) => c.status === "pass");
  return NextResponse.json(
    { ok, checks, at: Math.floor(Date.now() / 1000) },
    { headers: { "cache-control": "no-store" } },
  );
}
