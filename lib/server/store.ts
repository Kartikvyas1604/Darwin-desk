import "server-only";
import {
  canonicalJson,
  computeFleetSnapshot,
  decideEvolution,
  dedupeByTxRef,
  type EvolutionDecision,
  sha256Hex,
} from "@/lib/engine/pnl";
import type {
  AgentStatus,
  CoreAgent,
  HcsLedgerEvent,
  SpawnDecision,
  StoreAgent,
  StoreEvent,
  StrategyType,
} from "@/lib/engine/types";

/**
 * Fleet store — the web app's backend source of truth.
 *
 * Event sourcing, two modes:
 *  - `mirror`: when HEDERA_MIRROR_URL + HCS_TOPIC_ID are configured, events are
 *    fetched from the Hedera Mirror Node API and fed straight into the engine.
 *  - `engine-demo`: otherwise a seeded deterministic stream (mulberry32, fixed
 *    seed) exercises the exact same engine — identical formulas, dedupe, I1
 *    exclusion and canonical hashing as the live path.
 *
 * The deterministic seed guarantees SSR/CSR consistency and stable snapshots.
 */

// ---------- Roster ----------

export const DEMO_EPOCH = 12;
const DEMO_BASE_TS = 1796428800; // 2026-12-05 00:00 UTC — event stream sits just in the past
const SEED = 0xd425711;

export const BUILDER_WALLETS = ["0.0.6500001", "0.0.6500002"];

export const HOOK_POLICY = {
  hookAddress: "0x3c97Eb5260c84bcaE81C2fAbc661D32668cA40C0",
  hookAddressV1: "0xaf00B3f764BadAF3DB85F3A7CEc553fB5C29C0c0",
  chain: "sepolia",
  maxSwapMicroUsd: 50_000_000n,
  dailyLimitMicroUsd: 200_000_000n,
  maxTickDeltaPerWindow: 200,
  volatilityWindowSec: 300,
  maxSignatureValidity: 300,
} as const;

export const X402_COUNTERPARTIES = ["0.0.6644102", "0.0.6688755", "0.0.6710334", "0.0.6639908"];

interface RosterEntry extends StoreAgent {
  spawnedEpoch: number;
  x402QuotePriceMicroUsd: bigint;
  maxSwapMicroUsd: bigint;
  survivalFloorMicroUsd: bigint;
}

const ROSTER: RosterEntry[] = [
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
  },
];

// ---------- Deterministic event generation ----------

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

const PROFILES: Record<
  string,
  { x402Min: number; x402Var: number; defiGain: [number, number]; infN: [number, number]; infCost: [number, number] }
> = {
  "guard-01": { x402Min: 2, x402Var: 2, defiGain: [400_000, 1_300_000], infN: [3, 5], infCost: [10_000, 45_000] },
  "maker-02": { x402Min: 0, x402Var: 2, defiGain: [200_000, 800_000], infN: [3, 5], infCost: [12_000, 48_000] },
  "scout-03": { x402Min: 0, x402Var: 0, defiGain: [0, 0], infN: [5, 7], infCost: [70_000, 110_000] },
  "guard-04": { x402Min: 1, x402Var: 2, defiGain: [150_000, 500_000], infN: [3, 4], infCost: [8_000, 30_000] },
  "scout-04": { x402Min: 0, x402Var: 0, defiGain: [0, 0], infN: [4, 6], infCost: [70_000, 110_000] },
};

function generateLedger(): StoreEvent[] {
  const rand = mulberry32(SEED);
  const events: StoreEvent[] = [];
  let seq = 4210;

  for (const agent of ROSTER) {
    const profile = PROFILES[agent.agentId]!;
    const lastEpoch = agent.prunedEpoch ?? DEMO_EPOCH;
    for (let epoch = agent.spawnedEpoch; epoch <= lastEpoch; epoch++) {
      const epochStart = DEMO_BASE_TS - (DEMO_EPOCH - epoch) * 3600;
      const nX402 = profile.x402Min + Math.floor(rand() * profile.x402Var);
      const hasDefi = profile.defiGain[1] > 0;
      const nInf = profile.infN[0] + Math.floor(rand() * (profile.infN[1] - profile.infN[0] + 1));
      const nGas = Math.floor(rand() * 2) + 1;

      const push = (kind: StoreEvent["kind"], amountMicroUsd: bigint, note: string, minute: number) => {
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
              ? X402_COUNTERPARTIES[Math.floor(rand() * X402_COUNTERPARTIES.length)]!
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
        push(
          "REVENUE_X402",
          agent.x402QuotePriceMicroUsd,
          `x402 risk quote settled (${agent.x402QuotePriceMicroUsd / 1000n} mUSDC) to external agent`,
          Math.floor(rand() * 55) + 1,
        );
      }
      if (hasDefi) {
        const [lo, hi] = profile.defiGain;
        push(
          "REVENUE_DEFI",
          BigInt(Math.floor(rand() * (hi - lo)) + lo),
          DECISION_NOTES[agent.strategyType]![0],
          Math.floor(rand() * 55) + 1,
        );
      }
      for (let i = 0; i < nInf; i++) {
        const [lo, hi] = profile.infCost;
        push("COST_INFERENCE", -BigInt(Math.floor(rand() * (hi - lo)) + lo), "LLM inference paid via x402", Math.floor(rand() * 55) + 1);
      }
      for (let i = 0; i < nGas; i++) {
        push("COST_GAS", -BigInt(Math.floor(rand() * 400) + 60), "Hedera fee for HCS submit", Math.floor(rand() * 55) + 1);
      }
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
    note: "Verdict: zero revenue across billing cycles — swept to treasury, Hook pruned, ENSv2 subname revoked",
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

// ---------- In-memory store ----------

interface StoreState {
  epoch: number;
  agents: RosterEntry[]; // mutable copies (evolution mutates status/roster)
  history: StoreEvent[]; // seeded + evolution events
  nextSeq: number;
  rngState: number;
}

let state: StoreState | null = null;

function ensureState(): StoreState {
  if (state) return state;
  const history = generateLedger();
  state = {
    epoch: DEMO_EPOCH,
    agents: ROSTER.map((a) => ({ ...a })),
    history,
    nextSeq: 4999,
    rngState: (SEED ^ 0x9e3779b9) >>> 0,
  };
  return state;
}

function nextRand(): () => number {
  const s = ensureState();
  let a = s.rngState;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    s.rngState = t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function coreAgents(): CoreAgent[] {
  return ensureState().agents.map((a) => ({
    agentId: a.agentId,
    ensName: a.ensName,
    hederaAccountId: a.hederaAccountId,
    evmAddress: a.evmAddress,
    strategyType: a.strategyType,
    status: a.status,
    maxSwapMicroUsd: a.maxSwapMicroUsd,
    x402QuotePriceMicroUsd: a.x402QuotePriceMicroUsd,
    survivalFloorMicroUsd: a.survivalFloorMicroUsd,
    generation: a.generation,
  }));
}

function billingCycles(): Record<string, number> {
  const s = ensureState();
  const out: Record<string, number> = {};
  for (const a of s.agents) {
    const lastEpoch = a.prunedEpoch ?? s.epoch;
    out[a.agentId] = Math.max(0, lastEpoch - a.spawnedEpoch + 1);
  }
  return out;
}

function pushStoreEvent(
  kind: StoreEvent["kind"],
  agentId: string,
  amountMicroUsd: bigint,
  note: string,
  network: StoreEvent["txNetwork"],
): StoreEvent {
  const s = ensureState();
  const rand = nextRand();
  s.nextSeq += 1;
  const ev: StoreEvent = {
    v: 1,
    seq: s.nextSeq,
    ts: Math.floor(Date.now() / 1000),
    epoch: s.epoch,
    agentId,
    kind,
    amountMicroUsd: amountMicroUsd.toString(),
    counterparty: kind === "EVOLUTION_PRUNE" || kind === "EVOLUTION_SPAWN" ? "treasury" : "self",
    txRef: `epoch${Math.floor(rand() * 1e12).toString(16)}`,
    txNetwork: network,
    reasonHash: fakeHash(rand),
    note,
  };
  s.history = [ev, ...s.history];
  return ev;
}

// ---------- Mirror hydration (live path) ----------

let lastMirrorFetch = 0;
let mirrorCache: StoreEvent[] | null = null;

async function hydrateFromMirror(): Promise<void> {
  const url = process.env.HEDERA_MIRROR_URL;
  const topicId = process.env.HCS_TOPIC_ID;
  if (!url || !topicId) return; // engine-demo mode
  if (mirrorCache && Date.now() - lastMirrorFetch < 30_000) return;
  lastMirrorFetch = Date.now();
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/topics/${topicId}/messages?limit=100`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return;
    const body = (await res.json()) as { messages?: Array<{ message: string; sequence_number: number }> };
    const decoded: StoreEvent[] = [];
    for (const m of body.messages ?? []) {
      try {
        const parsed = JSON.parse(Buffer.from(m.message, "base64").toString("utf8")) as HcsLedgerEvent;
        decoded.push({
          ...parsed,
          seq: m.sequence_number,
          note: parsed.kind,
          txNetwork: url.includes("testnet") ? "HEDERA_TESTNET" : "HEDERA_MAINNET",
        });
      } catch {
        // Malformed mirror message — skip, never crash the feed.
      }
    }
    if (decoded.length > 0) {
      mirrorCache = decoded.sort((a, b) => b.ts - a.ts || b.seq - a.seq);
    }
  } catch {
    // Mirror unreachable — keep serving the deterministic stream.
  }
}

// ---------- Public API ----------

export type FeedSource = "mirror" | "engine-demo";

export function feedSource(): FeedSource {
  return process.env.HEDERA_MIRROR_URL && process.env.HCS_TOPIC_ID ? "mirror" : "engine-demo";
}

export function currentEpoch(): number {
  return ensureState().epoch;
}

export function storeHealth() {
  const s = ensureState();
  return {
    ok: true,
    epoch: s.epoch,
    source: feedSource(),
    topicId: process.env.HCS_TOPIC_ID ?? "demo",
    activeAgents: s.agents.filter((a) => a.status === "ACTIVE").length,
  };
}

export function allEvents(): StoreEvent[] {
  return feedSource() === "mirror" && mirrorCache ? mirrorCache : ensureState().history;
}

/** Hydrate from the mirror when configured; no-op otherwise. */
export async function hydrate(): Promise<void> {
  await hydrateFromMirror();
}

// ---------- DTO serialization (JSON-safe; bigints become decimal strings) ----------

export interface AgentSnapshotDTO {
  agent: {
    agentId: string;
    ensName: string;
    hederaAccountId: string;
    evmAddress: string;
    strategyType: StrategyType;
    status: AgentStatus;
    generation: number;
    parent: string;
    prunedEpoch: number | null;
    maxSwapMicroUsd: string;
    x402QuotePriceMicroUsd: string;
    survivalFloorMicroUsd: string;
  };
  grossRevenueMicroUsd: string;
  totalCostMicroUsd: string;
  netPnlMicroUsd: string;
  marginBps: string;
  nextPriceMicroUsd: string;
  decisionCount: number;
  prune: boolean;
}

export interface DossierDTO {
  agent: {
    agentId: string;
    ensName: string;
    hederaAccountId: string;
    evmAddress: string;
    strategyType: StrategyType;
    status: AgentStatus;
    generation: number;
    parent: string;
    prunedEpoch: number | null;
    spawnedEpoch: number;
    maxSwapMicroUsd: string;
    x402QuotePriceMicroUsd: string;
    survivalFloorMicroUsd: string;
  };
  epoch: number;
  netPnlMicroUsd: string;
  grossRevenueMicroUsd: string;
  totalCostMicroUsd: string;
  marginBps: string;
  stateHash: string;
  ensRecords: string[];
  events: EventDTO[];
}

export interface FleetDTO {
  epoch: number;
  stateHash: string;
  source: FeedSource;
  topicId: string;
  agents: AgentSnapshotDTO[];
  totals: {
    grossRevenueMicroUsd: string;
    totalCostMicroUsd: string;
    netPnlMicroUsd: string;
  };
  externalRevenueMicroUsd: string;
  /** Newest-first audit trail for the ledger + HCS feed views. */
  auditTrail: EventDTO[];
}

export interface EventDTO {
  seq: number;
  ts: number;
  epoch: number;
  agentId: string;
  kind: StoreEvent["kind"];
  amountMicroUsd: string;
  counterparty: string;
  txRef: string;
  txNetwork: StoreEvent["txNetwork"];
  note: string;
}

export function toEventDTO(e: StoreEvent): EventDTO {
  return {
    seq: e.seq,
    ts: e.ts,
    epoch: e.epoch,
    agentId: e.agentId,
    kind: e.kind,
    amountMicroUsd: e.amountMicroUsd,
    counterparty: e.counterparty,
    txRef: e.txRef,
    txNetwork: e.txNetwork,
    note: e.note,
  };
}

export function getFleetDTO(): FleetDTO {
  hydrateFromMirror(); // fire-and-forget refresh; sync snapshot uses the cache
  const s = ensureState();
  const epoch = s.epoch;
  const { snapshot, stateHash } = computeFleetSnapshot({
    events: allEvents(),
    agents: coreAgents(),
    epoch,
    builderWallets: BUILDER_WALLETS,
    billingCycles: billingCycles(),
  });

  const byId = new Map(snapshot.agents.map((a) => [a.agentId, a]));
  const decisionsByAgent = new Map<string, number>();
  for (const e of dedupeByTxRef(allEvents())) {
    if (e.epoch !== epoch || e.kind !== "DECISION") continue;
    decisionsByAgent.set(e.agentId, (decisionsByAgent.get(e.agentId) ?? 0) + 1);
  }

  const agents: AgentSnapshotDTO[] = s.agents
    .map((a) => {
      const snap = byId.get(a.agentId)!;
      return {
        agent: {
          agentId: a.agentId,
          ensName: a.ensName,
          hederaAccountId: a.hederaAccountId,
          evmAddress: a.evmAddress,
          strategyType: a.strategyType,
          status: a.status,
          generation: a.generation,
          parent: a.parent,
          prunedEpoch: a.prunedEpoch ?? null,
          maxSwapMicroUsd: a.maxSwapMicroUsd.toString(),
          x402QuotePriceMicroUsd: a.x402QuotePriceMicroUsd.toString(),
          survivalFloorMicroUsd: a.survivalFloorMicroUsd.toString(),
        },
        grossRevenueMicroUsd: snap.grossRevenueMicroUsd.toString(),
        totalCostMicroUsd: snap.totalCostMicroUsd.toString(),
        netPnlMicroUsd: snap.netPnlMicroUsd.toString(),
        marginBps: snap.marginBps.toString(),
        nextPriceMicroUsd: snap.nextPriceMicroUsd.toString(),
        decisionCount: decisionsByAgent.get(a.agentId) ?? 0,
        prune: snap.prune,
      };
    })
    .sort((a, b) => (a.agent.agentId < b.agent.agentId ? -1 : 1));

  // External x402 revenue: epoch window + full I1 exclusion + non-pruned agents.
  const fleetAccounts = new Set(
    s.agents.flatMap((a) => [a.hederaAccountId.toLowerCase(), a.evmAddress.toLowerCase()]),
  );
  const externalRevenueMicroUsd = dedupeByTxRef(allEvents())
    .filter(
      (e) =>
        e.epoch === epoch &&
        e.kind === "REVENUE_X402" &&
        !BUILDER_WALLETS.includes(e.counterparty.toLowerCase()) &&
        !fleetAccounts.has(e.counterparty.toLowerCase()) &&
        s.agents.some((a) => a.agentId === e.agentId && a.status !== "PRUNED"),
    )
    .reduce((acc, e) => acc + BigInt(e.amountMicroUsd), 0n);

  return {
    epoch,
    stateHash,
    source: feedSource(),
    topicId: process.env.HCS_TOPIC_ID ?? "demo",
    agents,
    totals: {
      grossRevenueMicroUsd: snapshot.totals.grossRevenueMicroUsd.toString(),
      totalCostMicroUsd: snapshot.totals.totalCostMicroUsd.toString(),
      netPnlMicroUsd: snapshot.totals.netPnlMicroUsd.toString(),
    },
    externalRevenueMicroUsd: externalRevenueMicroUsd.toString(),
    auditTrail: dedupeByTxRef(allEvents())
      .sort((a, b) => b.ts - a.ts || b.seq - a.seq)
      .slice(0, 120)
      .map(toEventDTO),
  };
}

// ---------- Dossier ----------

export function ensRecordsFor(agent: {
  agentId: string;
  ensName: string;
  evmAddress: string;
  strategyType: string;
  generation: number;
  x402QuotePriceMicroUsd: bigint;
}) {
  const priceUsd = Number(agent.x402QuotePriceMicroUsd) / 1_000_000;
  return [
    `agent-registration[erc7930:interops][${agent.agentId}] = "1"`,
    `agent-context = "strategy:${agent.strategyType.toLowerCase()};gen:${agent.generation}"`,
    `agent-endpoint[mcp] = "https://mcp.darwindesk.example/${agent.agentId}"`,
    `x402-price = "$${priceUsd}"; asset = "HBAR"`,
  ];
}

export function getAgentDossierDTO(agentId: string) {
  const s = ensureState();
  const agent = s.agents.find((a) => a.agentId === agentId);
  if (!agent) return null;
  const events = dedupeByTxRef(allEvents())
    .filter((e) => e.agentId === agentId)
    .sort((a, b) => b.ts - a.ts || b.seq - a.seq);
  const epoch = agent.prunedEpoch ?? s.epoch; // engine judges a pruned agent at its last epoch
  const { snapshot, stateHash } = computeFleetSnapshot({
    events: allEvents(),
    agents: coreAgents(),
    epoch,
    builderWallets: BUILDER_WALLETS,
    billingCycles: billingCycles(),
  });
  const snap = snapshot.agents.find((a) => a.agentId === agentId)!;
  return {
    agent: {
      agentId: agent.agentId,
      ensName: agent.ensName,
      hederaAccountId: agent.hederaAccountId,
      evmAddress: agent.evmAddress,
      strategyType: agent.strategyType,
      status: agent.status,
      generation: agent.generation,
      parent: agent.parent,
      prunedEpoch: agent.prunedEpoch ?? null,
      spawnedEpoch: agent.spawnedEpoch,
      maxSwapMicroUsd: agent.maxSwapMicroUsd.toString(),
      x402QuotePriceMicroUsd: agent.x402QuotePriceMicroUsd.toString(),
      survivalFloorMicroUsd: agent.survivalFloorMicroUsd.toString(),
    },
    epoch,
    netPnlMicroUsd: snap.netPnlMicroUsd.toString(),
    grossRevenueMicroUsd: snap.grossRevenueMicroUsd.toString(),
    totalCostMicroUsd: snap.totalCostMicroUsd.toString(),
    marginBps: snap.marginBps.toString(),
    stateHash,
    ensRecords: ensRecordsFor(agent),
    events: events.map(toEventDTO),
  };
}

// ---------- x402 quote (real HTTP 402 flow) ----------

export interface QuoteRequirements {
  x402Version: number;
  error: string;
  accepts: Array<{
    scheme: string;
    network: string;
    maxAmountRequired: string;
    resource: string;
    description: string;
    mimeType: string;
    payTo: string;
    asset: string;
    extra: { facilitator: string };
  }>;
}

export function quoteRequirements(agentId: string): QuoteRequirements | null {
  const s = ensureState();
  const agent = s.agents.find((a) => a.agentId === agentId);
  if (!agent || agent.status !== "ACTIVE") return null;
  const facilitator = process.env.BLOCKY402_FACILITATOR_URL ?? "https://blocky402.com";
  return {
    x402Version: 1,
    error: "X-PAYMENT header is required",
    accepts: [
      {
        scheme: "exact",
        network: process.env.X402_NETWORK ?? "hedera-testnet",
        maxAmountRequired: agent.x402QuotePriceMicroUsd.toString(),
        resource: `/api/agents/${agentId}/quote`,
        description: `Risk quote from ${agent.ensName}`,
        mimeType: "application/json",
        payTo: agent.hederaAccountId,
        asset: process.env.X402_ASSET ?? "HBAR",
        extra: { facilitator },
      },
    ],
  };
}

export function quoteBody(agentId: string) {
  const s = ensureState();
  const agent = s.agents.find((a) => a.agentId === agentId);
  if (!agent) return null;
  const { snapshot } = computeFleetSnapshot({
    events: allEvents(),
    agents: coreAgents(),
    epoch: s.epoch,
    builderWallets: BUILDER_WALLETS,
    billingCycles: billingCycles(),
  });
  const snap = snapshot.agents.find((a) => a.agentId === agentId)!;
  return {
    agentId: agent.agentId,
    ensName: agent.ensName,
    pair: "HBAR-USDC",
    riskScore: Math.max(0, Math.min(100, 100 - Number(snap.marginBps < 0n ? 0 : snap.marginBps) / 100)).toFixed(1),
    recommendedMaxSlippageBps: 45,
    liquidationRisk: agent.strategyType === "LIQUIDATION_GUARD" ? "low" : "medium",
    hcsTopicId: process.env.HCS_TOPIC_ID ?? "demo",
    stateHash: `0x${sha256Hex(canonicalJson(snap))}`,
    note: "Settlement is verified by the Blocky402 facilitator before the quote is released.",
  };
}

// ---------- Evolution runner ----------

export type EpochRunResult =
  | { ok: true; epoch: number; pruned: string | null; spawned: string | null; stateHash: string }
  | { ok: false; reason: "unauthorized" | "admin_key_not_configured" };

export function runEpoch(adminKey: string | null): EpochRunResult {
  const expected = process.env.ADMIN_API_KEY;
  if (!expected) return { ok: false, reason: "admin_key_not_configured" };
  if (!adminKey || adminKey !== expected) return { ok: false, reason: "unauthorized" };

  const s = ensureState();
  const { snapshot } = computeFleetSnapshot({
    events: allEvents(),
    agents: coreAgents(),
    epoch: s.epoch,
    builderWallets: BUILDER_WALLETS,
    billingCycles: billingCycles(),
  });
  const pnlByAgent = new Map(
    snapshot.agents.map((a) => [
      a.agentId,
      {
        grossRevenue: BigInt(a.grossRevenueMicroUsd),
        totalCost: BigInt(a.totalCostMicroUsd),
        netPnl: BigInt(a.netPnlMicroUsd),
        marginBps: BigInt(a.marginBps),
      },
    ]),
  );
  const decision: EvolutionDecision = decideEvolution(
    coreAgents(),
    pnlByAgent,
    billingCycles(),
  );

  const nextEpoch = s.epoch + 1;
  let pruned: string | null = null;
  let spawned: string | null = null;

  // Advance the epoch first so new events book into it.
  s.epoch = nextEpoch;

  for (const agentId of decision.pruned) {
    const agent = s.agents.find((a) => a.agentId === agentId);
    if (!agent || agent.status !== "ACTIVE") continue;
    pruned = agent.agentId;
    agent.status = "PRUNED";
    agent.prunedEpoch = nextEpoch;
    pushStoreEvent(
      "EVOLUTION_PRUNE",
      agent.agentId,
      0n,
      "Verdict: net P&L below survival floor — swept to treasury, Hook pruned, ENSv2 subname revoked",
      "SEPOLIA",
    );
  }

  if (decision.spawn && pruned) {
    const parent = s.agents.find((a) => a.agentId === decision.spawn!.parentAgentId);
    if (parent) {
      const spawn: SpawnDecision = decision.spawn;
      const prefix = spawn.parentAgentId.split("-")[0]!;
      const nextNum =
        s.agents
          .filter((a) => a.agentId.startsWith(`${prefix}-`))
          .map((a) => Number(a.agentId.split("-")[1]) || 0)
          .reduce((m, n) => Math.max(m, n), 0) + 1;
      const childId = `${prefix}-0${nextNum}`;
      spawned = childId;
      s.agents.push({
        agentId: childId,
        ensName: `${childId}.darwindesk.eth`,
        hederaAccountId: `0.0.65${20000 + s.agents.length}`,
        evmAddress: `0x${sha256Hex(childId).slice(0, 40)}`,
        strategyType: spawn.strategyType,
        status: "ACTIVE",
        maxSwapMicroUsd: spawn.maxSwapMicroUsd,
        x402QuotePriceMicroUsd: spawn.x402QuotePriceMicroUsd,
        survivalFloorMicroUsd: parent.survivalFloorMicroUsd,
        generation: spawn.generation,
        spawnedEpoch: nextEpoch,
        parent: parent.ensName,
      });
      pushStoreEvent(
        "EVOLUTION_SPAWN",
        childId,
        0n,
        `Spawned from ${parent.ensName} (gen ${spawn.generation}): quote price −5%, swap cap inherited`,
        "SEPOLIA",
      );
    }
  }

  const { stateHash } = computeFleetSnapshot({
    events: allEvents(),
    agents: coreAgents(),
    epoch: s.epoch,
    builderWallets: BUILDER_WALLETS,
    billingCycles: billingCycles(),
  });

  return { ok: true, epoch: nextEpoch, pruned, spawned, stateHash };
}
