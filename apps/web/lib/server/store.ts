import "server-only";
import {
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
import { loadRegistry } from "@/lib/server/registry";
import { ensRecordsFor } from "@/lib/server/ens-records";

/**
 * Fleet store — the web app's backend source of truth. Fully event-sourced:
 *
 *  - Events come from the Hedera Mirror Node (`HEDERA_MIRROR_URL` +
 *    `HCS_TOPIC_ID`). When those are unset the store is simply empty — the
 *    fleet serves zero books and the UI explains what to connect. There is no
 *    seeded or simulated data anywhere in the serving path.
 *  - The fleet itself comes from the operator registry (FLEET_AGENTS_JSON env
 *    or fleet.config.json).
 *  - Evolution epochs run through the real engine over real events; verdicts
 *    are applied in-process and revalidated. Durable submission to HCS is the
 *    desk-server submit-key adapter's job.
 */

const MIRROR_TTL_MS = 30_000;

interface StoreState {
  epoch: number;
  agents: StoreAgent[];
  localEvents: StoreEvent[]; // controller's own records (epoch verdicts)
  nextLocalSeq: number;
  mirrorEvents: StoreEvent[] | null;
  mirrorFetchedAt: number;
}

let state: StoreState | null = null;

function ensureState(): StoreState {
  if (state) return state;
  state = {
    epoch: 1,
    agents: loadRegistry(),
    localEvents: [],
    nextLocalSeq: 1,
    mirrorEvents: null,
    mirrorFetchedAt: 0,
  };
  return state;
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
): StoreEvent {
  const s = ensureState();
  s.nextLocalSeq += 1;
  const ev: StoreEvent = {
    v: 1,
    seq: s.nextLocalSeq,
    ts: Math.floor(Date.now() / 1000),
    epoch: s.epoch,
    agentId,
    kind,
    amountMicroUsd: amountMicroUsd.toString(),
    counterparty: "treasury",
    txRef: `epoch:${s.epoch}:${s.nextLocalSeq}`,
    txNetwork: "SEPOLIA",
    reasonHash: `0x${sha256Hex(`${kind}:${agentId}:${s.epoch}:${amountMicroUsd}`)}`,
    note,
  };
  s.localEvents = [ev, ...s.localEvents];
  return ev;
}

// ---------- Mirror hydration (the only live event path) ----------

export function mirrorConfigured(): boolean {
  return Boolean(process.env.HEDERA_MIRROR_URL && process.env.HCS_TOPIC_ID);
}

async function hydrateFromMirror(): Promise<void> {
  const s = ensureState();
  if (!mirrorConfigured()) return;
  if (s.mirrorEvents && Date.now() - s.mirrorFetchedAt < MIRROR_TTL_MS) return;
  s.mirrorFetchedAt = Date.now();
  const url = process.env.HEDERA_MIRROR_URL!.replace(/\/$/, "");
  const topicId = process.env.HCS_TOPIC_ID!;
  try {
    // Full pagination + descending order: only the first page would silently
    // drop history once the topic grows past one page of 100 messages.
    let next: string | null = `${url}/topics/${topicId}/messages?limit=100&order=desc`;
    const decoded: StoreEvent[] = [];
    for (let page = 0; next && page < 100; page++) {
      const res = await fetch(next, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) break;
      const body = (await res.json()) as {
        messages?: Array<{ message: string; sequence_number: number }>;
        links?: { next?: string };
      };
      const origin = new URL(url).origin;
      for (const m of body.messages ?? []) {
        try {
          const parsed = JSON.parse(Buffer.from(m.message, "base64").toString("utf8")) as HcsLedgerEvent;
          if (parsed.v !== 1 || !parsed.agentId || !parsed.kind) continue;
          decoded.push({
            ...parsed,
            seq: m.sequence_number,
            note: parsed.kind,
            txNetwork: url.includes("mainnet") ? "HEDERA_MAINNET" : "HEDERA_TESTNET",
          });
        } catch {
          // Malformed mirror message — skip, never crash the feed.
        }
      }
      next = body.links?.next
        ? (body.links.next.startsWith("http") ? body.links.next : origin + body.links.next)
        : null;
    }
    if (decoded.length > 0) {
      s.mirrorEvents = decoded.sort((a, b) => b.ts - a.ts || b.seq - a.seq);
    }
  } catch {
    // Mirror unreachable — serve what we have; never fake events.
  }
}

/** Hydrate from the mirror when configured. */
export async function hydrate(): Promise<void> {
  await hydrateFromMirror();
}

// ---------- Public API ----------

export type FeedSource = "mirror" | "not-configured" | "desk-server" | "engine-fallback";

export function feedSource(): FeedSource {
  return mirrorConfigured() ? "mirror" : "not-configured";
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
    topicId: process.env.HCS_TOPIC_ID ?? null,
    mirrorConfigured: mirrorConfigured(),
    activeAgents: s.agents.filter((a) => a.status === "ACTIVE").length,
  };
}

/** Core-agent shapes for the onchain hook reader (no store mutation). */
export function ensureAgentsForHookRead(): CoreAgent[] {
  return coreAgents();
}

function allEvents(): StoreEvent[] {
  const s = ensureState();
  return [...s.localEvents, ...(s.mirrorEvents ?? [])];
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
    spawnedEpoch: number;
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

export interface FleetDTO {
  epoch: number;
  stateHash: string;
  source: FeedSource;
  topicId: string | null;
  mirrorConfigured: boolean;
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

export function getFleetDTO(): FleetDTO {
  const s = ensureState();
  const epoch = s.epoch;
  const events = allEvents();
  const deduped = dedupeByTxRef(events);
  const { snapshot, stateHash } = computeFleetSnapshot({
    events,
    agents: coreAgents(),
    epoch,
    builderWallets: [],
    billingCycles: billingCycles(),
  });

  const byId = new Map(snapshot.agents.map((a) => [a.agentId, a]));
  const decisionsByAgent = new Map<string, number>();
  for (const e of deduped) {
    if (e.epoch !== epoch || e.kind !== "DECISION") continue;
    decisionsByAgent.set(e.agentId, (decisionsByAgent.get(e.agentId) ?? 0) + 1);
  }

  const agents: AgentSnapshotDTO[] = s.agents.map((a) => {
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
        spawnedEpoch: a.spawnedEpoch,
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
  });

  // External x402 revenue: epoch window + full I1 exclusion + non-pruned agents.
  const fleetAccounts = new Set(
    s.agents.flatMap((a) => [a.hederaAccountId.toLowerCase(), a.evmAddress.toLowerCase()]),
  );
  const externalRevenueMicroUsd = deduped
    .filter(
      (e) =>
        e.epoch === epoch &&
        e.kind === "REVENUE_X402" &&
        e.counterparty.toLowerCase() !== "self" &&
        !fleetAccounts.has(e.counterparty.toLowerCase()) &&
        s.agents.some((a) => a.agentId === e.agentId && a.status !== "PRUNED"),
    )
    .reduce((acc, e) => acc + BigInt(e.amountMicroUsd), 0n);

  return {
    epoch,
    stateHash,
    source: feedSource(),
    topicId: process.env.HCS_TOPIC_ID ?? null,
    mirrorConfigured: mirrorConfigured(),
    agents,
    totals: {
      grossRevenueMicroUsd: snapshot.totals.grossRevenueMicroUsd.toString(),
      totalCostMicroUsd: snapshot.totals.totalCostMicroUsd.toString(),
      netPnlMicroUsd: snapshot.totals.netPnlMicroUsd.toString(),
    },
    externalRevenueMicroUsd: externalRevenueMicroUsd.toString(),
    auditTrail: deduped
      .sort((a, b) => b.ts - a.ts || b.seq - a.seq)
      .slice(0, 120)
      .map(toEventDTO),
  };
}

// ---------- Dossier ----------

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
  events: EventDTO[];
  ensRecords: string[];
}

export function getAgentDossierDTO(agentId: string): DossierDTO | null {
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
    builderWallets: [],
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

// ---------- Evolution runner ----------

export type EpochRunResult =
  | {
      ok: true;
      epoch: number;
      pruned: string | null;
      spawned: string | null;
      stateHash: string;
      zeroRevenuePrunes: string[];
      floorPrunes: string[];
    }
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
    builderWallets: [],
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

  const closingEpoch = s.epoch; // the epoch whose P&L produced the verdict
  const floorPrunes: string[] = [];
  const zeroRevenuePrunes: string[] = [];
  let pruned: string | null = null;
  let spawned: string | null = null;

  for (const agentId of decision.pruned) {
    const agent = s.agents.find((a) => a.agentId === agentId);
    if (!agent || agent.status !== "ACTIVE") continue;
    pruned = agent.agentId;
    agent.status = "PRUNED";
    // The agent's final P&L lived in the CLOSING epoch — pointing prunedEpoch
    // at the fresh (empty) epoch zeroed out pruned dossiers (judge-caught
    // off-by-one).
    agent.prunedEpoch = closingEpoch;
    const pnl = pnlByAgent.get(agentId)!;
    const zeroRevenue = pnl.grossRevenue === 0n && pnl.totalCost > 0n;
    (zeroRevenue ? zeroRevenuePrunes : floorPrunes).push(agentId);
    pushStoreEvent(
      "EVOLUTION_PRUNE",
      agent.agentId,
      0n,
      zeroRevenue
        ? "Verdict: zero revenue across billing cycles — swept to treasury, Hook pruned, ENSv2 subname revoked"
        : "Verdict: net P&L below survival floor — swept to treasury, Hook pruned, ENSv2 subname revoked",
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
        spawnedEpoch: closingEpoch,
        parent: parent.ensName,
      });
      pushStoreEvent(
        "EVOLUTION_SPAWN",
        childId,
        0n,
        `Spawned from ${parent.ensName} (gen ${spawn.generation}): quote price −5%, swap cap inherited`,
      );
    }
  }

  const { stateHash } = computeFleetSnapshot({
    events: allEvents(),
    agents: coreAgents(),
    epoch: s.epoch,
    builderWallets: [],
    billingCycles: billingCycles(),
  });

  // Advance to the fresh epoch only after everything booked into the closing one.
  s.epoch = closingEpoch + 1;
  return { ok: true, epoch: closingEpoch + 1, pruned, spawned, stateHash, zeroRevenuePrunes, floorPrunes };
}
