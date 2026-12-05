/**
 * Fleet domain model + deterministic demo data.
 *
 * Types and formulas mirror the DarwinDesk agent spec (agent/AGENTs.md §5):
 * money is bigint micro-USDC, P&L math is integer-only, and given the same
 * seed the generator produces byte-identical snapshots (invariant I5).
 * This is demo data for the UI — the live system reads HCS via the mirror node.
 */

// ---------- Types (spec §5.1 / §5.2) ----------

export type StrategyType = "LIQUIDATION_GUARD" | "VOLATILITY_MAKER" | "SIGNAL_SCOUT";
export type AgentStatus = "ACTIVE" | "PAUSED" | "PRUNED";
export type LedgerKind =
  | "REVENUE_X402"
  | "REVENUE_DEFI"
  | "COST_INFERENCE"
  | "COST_GAS"
  | "DECISION"
  | "EVOLUTION_PRUNE"
  | "EVOLUTION_SPAWN";

export interface AgentState {
  agentId: string;
  ensName: string;
  hederaAccountId: string;
  evmAddress: `0x${string}`;
  strategyType: StrategyType;
  status: AgentStatus;
  maxSwapMicroUsd: bigint;
  x402QuotePriceMicroUsd: bigint;
  survivalFloorMicroUsd: bigint;
  generation: number;
  spawnedEpoch: number;
  prunedEpoch?: number;
  parent: string; // "darwindesk.eth" for gen 1, parent ENS name for children
  riskTone: "calm" | "wired" | "hunting";
}

export interface HcsLedgerEvent {
  v: 1;
  seq: number;
  ts: number; // unix seconds
  epoch: number;
  agentId: string;
  kind: LedgerKind;
  amountMicroUsd: string; // signed integer string (spec keeps strings for JSON safety)
  counterparty: string;
  txRef: string;
  txNetwork: "HEDERA_TESTNET" | "SEPOLIA" | "UNICHAIN_SEPOLIA";
  reasonHash: string;
  note: string;
}

export interface AgentSnapshot {
  agent: AgentState;
  grossRevenueMicroUsd: bigint;
  totalCostMicroUsd: bigint;
  netPnlMicroUsd: bigint;
  marginBps: bigint;
  decisionCount: number;
}

export interface FleetSnapshot {
  epoch: number;
  agents: AgentSnapshot[];
  totals: {
    grossRevenueMicroUsd: bigint;
    totalCostMicroUsd: bigint;
    netPnlMicroUsd: bigint;
  };
  externalRevenueMicroUsd: bigint; // non-builder counterparties only (invariant I1)
  stateHash: string;
}

// ---------- Strategy metadata ----------

export const STRATEGY_META: Record<
  StrategyType,
  { label: string; short: string; blurb: string }
> = {
  LIQUIDATION_GUARD: {
    label: "Liquidation Guard",
    short: "GUARD",
    blurb:
      "Watches Hedera lending pools for liquidation distance and sells protective risk quotes to leveraged agents over x402.",
  },
  VOLATILITY_MAKER: {
    label: "Volatility Maker",
    short: "MAKER",
    blurb:
      "Runs guarded rebalances through the Uniswap v4 AgentGuardHook when realized volatility drifts out of its band.",
  },
  SIGNAL_SCOUT: {
    label: "Signal Scout",
    short: "SCOUT",
    blurb:
      "Scans mempool and oracle feeds for pre-trade signals, selling stateless HTTP 402 quotes with zero signup.",
  },
};

// ---------- Roster ----------

/** Fixed reference time for the demo (all timestamps derive from this). */
export const DEMO_BASE_TS = 1796428800; // 2026-12-05 00:00 UTC — event stream sits just in the past
export const DEMO_EPOCH = 12;

export const FLEET: AgentState[] = [
  {
    agentId: "guard-01",
    ensName: "guard-01.darwindesk.eth",
    hederaAccountId: "0.0.6514021",
    evmAddress: "0x3f9a11c2d0e4b7f6a5d8c9e2b104fa3d17c8e601",
    strategyType: "LIQUIDATION_GUARD",
    status: "ACTIVE",
    maxSwapMicroUsd: 50_000_000n,
    x402QuotePriceMicroUsd: 20_000n,
    survivalFloorMicroUsd: -500_000n,
    generation: 1,
    spawnedEpoch: 1,
    parent: "darwindesk.eth",
    riskTone: "calm",
  },
  {
    agentId: "maker-02",
    ensName: "maker-02.darwindesk.eth",
    hederaAccountId: "0.0.6514778",
    evmAddress: "0x8d41e9f6b2c704ad3e5f18c9b6a042d7ef5c1293",
    strategyType: "VOLATILITY_MAKER",
    status: "ACTIVE",
    maxSwapMicroUsd: 50_000_000n,
    x402QuotePriceMicroUsd: 25_000n,
    survivalFloorMicroUsd: -500_000n,
    generation: 1,
    spawnedEpoch: 1,
    parent: "darwindesk.eth",
    riskTone: "wired",
  },
  {
    agentId: "scout-03",
    ensName: "scout-03.darwindesk.eth",
    hederaAccountId: "0.0.6515102",
    evmAddress: "0x22c7b4d9e1f80a35c6d2b94e7f01a8c3d5e96b47",
    strategyType: "SIGNAL_SCOUT",
    status: "ACTIVE",
    maxSwapMicroUsd: 25_000_000n,
    x402QuotePriceMicroUsd: 5_000n,
    survivalFloorMicroUsd: -500_000n,
    generation: 1,
    spawnedEpoch: 1,
    parent: "darwindesk.eth",
    riskTone: "hunting",
  },
  {
    agentId: "guard-04",
    ensName: "guard-04.darwindesk.eth",
    hederaAccountId: "0.0.6519840",
    evmAddress: "0x6b02de5c8a1f43b9e7d06c4a2f8519e3b7cda520",
    strategyType: "LIQUIDATION_GUARD",
    status: "ACTIVE",
    maxSwapMicroUsd: 47_500_000n,
    x402QuotePriceMicroUsd: 19_000n,
    survivalFloorMicroUsd: -500_000n,
    generation: 2,
    spawnedEpoch: 11,
    parent: "guard-01.darwindesk.eth",
    riskTone: "calm",
  },
  {
    agentId: "scout-04",
    ensName: "scout-04.darwindesk.eth",
    hederaAccountId: "0.0.6518206",
    evmAddress: "0x9e15a3c7d204fb68e9c1b5a04d72f3e6c8b9d174",
    strategyType: "SIGNAL_SCOUT",
    status: "PRUNED",
    maxSwapMicroUsd: 25_000_000n,
    x402QuotePriceMicroUsd: 10_000n,
    survivalFloorMicroUsd: -500_000n,
    generation: 1,
    spawnedEpoch: 1,
    prunedEpoch: 10,
    parent: "darwindesk.eth",
    riskTone: "hunting",
  },
];

export const AGENT_BY_ID = new Map(FLEET.map((a) => [a.agentId, a]));

/** Builder wallets — excluded from external revenue (invariant I1). */
export const BUILDER_WALLETS = new Set(["0.0.6500001", "0.0.6500002"]);

/** Other hackathon teams' agent wallets (x402 counterparties, I1-safe). */
const COUNTERPARTIES = ["0.0.6644102", "0.0.6688755", "0.0.6710334", "0.0.6639908"];

// ---------- Deterministic seeded RNG ----------

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEED = 0xd425711; // deterministic demo seed ("darwin" hex-ish, valid)

function fakeHash(rand: () => number): `0x${string}` {
  let out = "0x";
  for (let i = 0; i < 64; i++) out += Math.floor(rand() * 16).toString(16);
  return out as `0x${string}`;
}

function fakeTxRef(rand: () => number): string {
  let out = "";
  for (let i = 0; i < 48; i++) out += Math.floor(rand() * 16).toString(16);
  return out;
}

// ---------- Ledger generation ----------

const PER_AGENT_PROFILE: Record<
  string,
  { x402Min: number; x402Var: number; defiGain: [number, number]; infN: [number, number]; infCost: [number, number] }
> = {
  // guard-01 is the fittest survivor: steady quotes + one meaningful defi win per epoch.
  "guard-01": { x402Min: 2, x402Var: 2, defiGain: [400_000, 1_300_000], infN: [3, 5], infCost: [10_000, 45_000] },
  // maker-02: mostly defi execution revenue.
  "maker-02": { x402Min: 0, x402Var: 2, defiGain: [200_000, 800_000], infN: [3, 5], infCost: [12_000, 48_000] },
  // scout-03: spends on inference, sells nothing — below the survival floor every epoch,
  // which is what the per-epoch engine (Contracts/packages/shared/src/pnlEngine.ts) needs.
  "scout-03": { x402Min: 0, x402Var: 0, defiGain: [0, 0], infN: [5, 7], infCost: [70_000, 110_000] },
  // guard-04: spawned at epoch 11, inherits guard-01's edge at a lower price.
  "guard-04": { x402Min: 1, x402Var: 2, defiGain: [150_000, 500_000], infN: [3, 4], infCost: [8_000, 30_000] },
  // scout-04: pruned at epoch 10 — its final epoch already sat below the floor.
  "scout-04": { x402Min: 0, x402Var: 0, defiGain: [0, 0], infN: [4, 6], infCost: [70_000, 110_000] },
};

const DECISION_NOTES: Record<StrategyType, string[]> = {
  LIQUIDATION_GUARD: [
    "Recomputed liquidation distance on HBAR-USDC; sold guard quote to external agent",
    "Volatility band normal; no rebalance required this tick",
    "Collateral drift detected; issued protective quote over x402",
  ],
  VOLATILITY_MAKER: [
    "Realized vol crossed upper band; executed guarded rebalance via AgentGuardHook",
    "Pool tick delta within 200-tick window; swap allowed",
    "Circuit breaker checked; range narrowed to survive vol spike",
  ],
  SIGNAL_SCOUT: [
    "Scanned oracle lag; published low-confidence quote",
    "Feed degraded; skipped billing cycle",
    "Mempool signal weak; inference spent, no sale",
  ],
};

/** Epoch-windowed deterministic ledger. Epochs 10–12, ~90 events. */
export function generateLedger(): HcsLedgerEvent[] {
  const rand = mulberry32(SEED);
  const events: HcsLedgerEvent[] = [];
  let seq = 4210;

  for (const agent of FLEET) {
    const profile = PER_AGENT_PROFILE[agent.agentId]!;
    const firstEpoch = agent.spawnedEpoch;
    // Pruned agents stop writing ledger events at their prune epoch — the
    // books stay where the engine closed them.
    const lastEpoch = agent.prunedEpoch ?? DEMO_EPOCH;
    for (let epoch = firstEpoch; epoch <= lastEpoch; epoch++) {
      const epochStart = DEMO_BASE_TS - (DEMO_EPOCH - epoch) * 3600;
      const nX402 = profile.x402Min + Math.floor(rand() * profile.x402Var);
      const hasDefi = profile.defiGain[1] > 0;
      const nInf = profile.infN[0] + Math.floor(rand() * (profile.infN[1] - profile.infN[0] + 1));
      const nGas = Math.floor(rand() * 2) + 1;

      const push = (
        kind: LedgerKind,
        amountMicroUsd: bigint,
        note: string,
        minute: number,
      ) => {
        seq += 1;
        events.push({
          v: 1,
          seq,
          ts: epochStart + minute * 60,
          epoch,
          agentId: agent.agentId,
          kind,
          amountMicroUsd: amountMicroUsd.toString(),
          counterparty:
            kind === "REVENUE_X402"
              ? COUNTERPARTIES[Math.floor(rand() * COUNTERPARTIES.length)]!
              : kind === "REVENUE_DEFI"
                ? "pool"
                : "self",
          txRef: fakeTxRef(rand),
          txNetwork: "HEDERA_TESTNET",
          reasonHash: fakeHash(rand),
          note,
        });
      };

      for (let i = 0; i < nX402; i++) {
        const price = agent.x402QuotePriceMicroUsd;
        push(
          "REVENUE_X402",
          price,
          `x402 risk quote settled (${price / 1000n} mUSDC) to external agent`,
          Math.floor(rand() * 55) + 1,
        );
      }
      if (hasDefi) {
        const [lo, hi] = profile.defiGain;
        const gain = BigInt(Math.floor(rand() * (hi - lo)) + lo);
        push(
          "REVENUE_DEFI",
          gain,
          DECISION_NOTES[agent.strategyType]![0],
          Math.floor(rand() * 55) + 1,
        );
      }
      for (let i = 0; i < nInf; i++) {
        const [lo, hi] = profile.infCost;
        const cost = BigInt(Math.floor(rand() * (hi - lo)) + lo);
        push(
          "COST_INFERENCE",
          -cost,
          "LLM inference paid via x402",
          Math.floor(rand() * 55) + 1,
        );
      }
      for (let i = 0; i < nGas; i++) {
        push("COST_GAS", -BigInt(Math.floor(rand() * 400) + 60), "Hedera fee for HCS submit", Math.floor(rand() * 55) + 1);
      }
      // One decision trace per epoch per active agent
      push(
        "DECISION",
        0n,
        DECISION_NOTES[agent.strategyType]![Math.floor(rand() * 3)]!,
        Math.floor(rand() * 55) + 1,
      );
    }
  }

  // Past evolution events (epoch 10 prune, epoch 11 spawn)
  seq += 1;
  events.push({
    v: 1,
    seq,
    ts: DEMO_BASE_TS - 2 * 3600 + 3540,
    epoch: 10,
    agentId: "scout-04",
    kind: "EVOLUTION_PRUNE",
    amountMicroUsd: "0",
    counterparty: "treasury",
    txRef: fakeTxRef(rand),
    txNetwork: "SEPOLIA",
    reasonHash: fakeHash(rand),
    note: "netPnl below survival floor — swept to treasury, ENSv2 endpoint revoked, Hook pruned",
  });
  seq += 1;
  events.push({
    v: 1,
    seq,
    ts: DEMO_BASE_TS - 3600 + 120,
    epoch: 11,
    agentId: "guard-04",
    kind: "EVOLUTION_SPAWN",
    amountMicroUsd: "0",
    counterparty: "treasury",
    txRef: fakeTxRef(rand),
    txNetwork: "SEPOLIA",
    reasonHash: fakeHash(rand),
    note: "Spawned from guard-01 (gen 2): quote price −5%, swap cap inherited",
  });

  events.sort((a, b) => b.ts - a.ts || b.seq - a.seq);
  return events;
}

// ---------- Deterministic P&L engine (mirrors Contracts/packages/shared/src/pnlEngine.ts) ----------

/** Keeps the first event per txRef — UNIQUE(tx_ref), spec §5 / engine `dedupeByTxRef`. */
export function dedupeByTxRef(events: HcsLedgerEvent[]): HcsLedgerEvent[] {
  const seen = new Set<string>();
  const out: HcsLedgerEvent[] = [];
  for (const e of events) {
    if (seen.has(e.txRef)) continue;
    seen.add(e.txRef);
    out.push(e);
  }
  return out;
}

/** All fleet agent accounts + builder wallets — excluded from x402 revenue (invariant I1). */
const FLEET_ACCOUNTS = new Set(FLEET.flatMap((a) => [a.hederaAccountId.toLowerCase(), a.evmAddress.toLowerCase()]));

export function computeAgentSnapshot(
  agent: AgentState,
  events: HcsLedgerEvent[],
  epoch: number = DEMO_EPOCH,
): AgentSnapshot {
  let gross = 0n;
  let cost = 0n;
  let decisions = 0;
  for (const e of events) {
    if (e.agentId !== agent.agentId) continue;
    if (e.epoch !== epoch) continue; // the engine computes per-epoch P&L
    const amt = BigInt(e.amountMicroUsd);
    if (e.kind === "REVENUE_X402" || e.kind === "REVENUE_DEFI") {
      const cp = e.counterparty.toLowerCase();
      // I1: no self-dealing — builder wallets, fleet accounts, and "self" never count.
      if (e.kind === "REVENUE_X402") {
        if (BUILDER_WALLETS.has(cp) || FLEET_ACCOUNTS.has(cp) || cp === "self") continue;
      }
      gross += amt;
    } else if (e.kind === "COST_INFERENCE" || e.kind === "COST_GAS") {
      cost += -amt; // costs are stored negative
    } else if (e.kind === "DECISION") {
      decisions += 1;
    }
  }
  const net = gross - cost;
  const marginBps = gross === 0n ? -10_000n : (net * 10_000n) / gross;
  return {
    agent,
    grossRevenueMicroUsd: gross,
    totalCostMicroUsd: cost,
    netPnlMicroUsd: net,
    marginBps,
    decisionCount: decisions,
  };
}

export function computeFleetSnapshot(
  events: HcsLedgerEvent[],
  epoch: number = DEMO_EPOCH,
): FleetSnapshot {
  const deduped = dedupeByTxRef(events); // UNIQUE(tx_ref) — first event per tx wins
  const agents = FLEET.map((a) => computeAgentSnapshot(a, deduped, epoch));
  const totals = agents.reduce(
    (acc, s) => ({
      grossRevenueMicroUsd: acc.grossRevenueMicroUsd + s.grossRevenueMicroUsd,
      totalCostMicroUsd: acc.totalCostMicroUsd + s.totalCostMicroUsd,
      netPnlMicroUsd: acc.netPnlMicroUsd + s.netPnlMicroUsd,
    }),
    { grossRevenueMicroUsd: 0n, totalCostMicroUsd: 0n, netPnlMicroUsd: 0n },
  );
  const external = deduped
    .filter(
      (e) =>
        e.epoch === epoch &&
        e.kind === "REVENUE_X402" &&
        !BUILDER_WALLETS.has(e.counterparty.toLowerCase()) &&
        !FLEET_ACCOUNTS.has(e.counterparty.toLowerCase()) &&
        FLEET.some((a) => a.agentId === e.agentId && a.status !== "PRUNED"),
    )
    .reduce((acc, e) => acc + BigInt(e.amountMicroUsd), 0n);

  return {
    epoch,
    agents,
    totals,
    externalRevenueMicroUsd: external,
    stateHash: demoStateHash(deduped),
  };
}

/** FNV-1a over the canonical event string — deterministic demo stand-in for the engine's
 *  `0x` + sha256Hex(canonicalJson) (real replay runs in Node with node:crypto). */
export function demoStateHash(events: HcsLedgerEvent[]): string {
  let h = 0x811c9dc5;
  const canonical = events
    .slice()
    .sort((a, b) => a.seq - b.seq)
    .map((e) => `${e.seq}:${e.agentId}:${e.kind}:${e.amountMicroUsd}`)
    .join("|");
  for (let i = 0; i < canonical.length; i++) {
    h ^= canonical.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const hex = h.toString(16).padStart(8, "0");
  return `0x${hex.slice(0, 4)}…${hex.slice(-4)}`;
}

// ---------- ENS records (ENSIP-25/26/31, demo values) ----------

export interface EnsRecords {
  ensName: string;
  agentRegistration: string; // ENSIP-25
  context: string; // ENSIP-26 agent-context
  endpointMcp: string; // ENSIP-26 agent-endpoint[mcp]
  paymentPrefs: string; // ENSIP-31
  owner: string;
}

export function ensRecordsFor(agent: AgentState): EnsRecords {
  return {
    ensName: agent.evmAddress ? agent.ensName : agent.ensName,
    agentRegistration: `agent-registration[erc7930:interops][${agent.agentId}] = "1"`,
    context: `agent-context = "strategy:${agent.strategyType.toLowerCase()};gen:${agent.generation}"`,
    endpointMcp: `agent-endpoint[mcp] = "https://mcp.darwindesk.example/${agent.agentId}"`,
    paymentPrefs: `x402-price = "$${Number(agent.x402QuotePriceMicroUsd) / 1_000_000}"; asset = "HBAR"`,
    owner: agent.evmAddress,
  };
}

// ---------- Adaptive pricing + evolution rules (spec §5.3/§5.4) ----------

export function nextQuotePrice(marginBps: bigint, current: bigint): bigint {
  if (marginBps < 2_000n) {
    return (current * 125n) / 100n < 250_000n ? (current * 125n) / 100n : 250_000n;
  }
  if (marginBps > 6_000n) {
    return (current * 90n) / 100n > 5_000n ? (current * 90n) / 100n : 5_000n;
  }
  return current;
}

export function shouldPrune(s: AgentSnapshot, billingCycles: number = DEMO_EPOCH): boolean {
  if (s.agent.status === "PRUNED") return false;
  if (s.netPnlMicroUsd < s.agent.survivalFloorMicroUsd) return true;
  // Zero-revenue rule, as in Contracts/packages/shared/src/pnlEngine.ts
  return s.totalCostMicroUsd > 0n && s.grossRevenueMicroUsd === 0n && billingCycles >= 3;
}

export const MAX_FLEET_SIZE = 5;
export const SURVIVAL_FLOOR = -500_000n; // -$0.50
