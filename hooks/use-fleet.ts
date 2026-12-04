"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  computeFleetSnapshot,
  DEMO_EPOCH,
  FLEET,
  generateLedger,
  MAX_FLEET_SIZE,
  shouldPrune,
  type AgentState,
  type FleetSnapshot,
  type HcsLedgerEvent,
  type LedgerKind,
} from "@/lib/fleet";

/**
 * Live fleet state. Starts from the same deterministic snapshot the server
 * rendered (hydration-safe), then advances with a seeded event stream every
 * tick. `runEpoch` executes the spec's prune/spawn rules client-side so the
 * Evolution Epoch demo works without a backend.
 */

const TICK_MS = 3200;

function makeContinuationRng() {
  // Continue the demo stream deterministically after the base ledger.
  let a = (0xd425711 ^ 0x9e3779b9) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const X402_COUNTERPARTIES = ["0.0.6644102", "0.0.6688755", "0.0.6710334", "0.0.6639908"];

function nextLiveEvent(
  rng: () => number,
  agents: AgentState[],
  seq: number,
  now: number,
): HcsLedgerEvent | null {
  const active = agents.filter((a) => a.status === "ACTIVE");
  if (active.length === 0) return null;
  const agent = active[Math.floor(rng() * active.length)]!;
  const roll = rng();
  let kind: LedgerKind;
  let amount: bigint;
  let counterparty = "self";
  let note: string;
  if (roll < 0.42) {
    kind = "REVENUE_X402";
    amount = agent.x402QuotePriceMicroUsd;
    counterparty = X402_COUNTERPARTIES[Math.floor(rng() * X402_COUNTERPARTIES.length)]!;
    note = "x402 risk quote settled to external agent";
  } else if (roll < 0.62) {
    kind = "REVENUE_DEFI";
    amount = BigInt(Math.floor(rng() * 500_000) + 90_000);
    counterparty = "pool";
    note = "Guarded rebalance realized margin via AgentGuardHook";
  } else if (roll < 0.88) {
    kind = "COST_INFERENCE";
    amount = -BigInt(Math.floor(rng() * 8_000) + 2_400);
    note = "LLM inference paid via x402";
  } else {
    kind = "COST_GAS";
    amount = -BigInt(Math.floor(rng() * 300) + 50);
    note = "Hedera fee for HCS submit";
  }
  return {
    v: 1,
    seq,
    ts: now,
    epoch: DEMO_EPOCH,
    agentId: agent.agentId,
    kind,
    amountMicroUsd: amount.toString(),
    counterparty,
    txRef: `live${Math.floor(rng() * 1e12).toString(16).padStart(12, "0")}`,
    txNetwork: "HEDERA_TESTNET",
    reasonHash: `0x${Math.floor(rng() * 1e16).toString(16).padStart(16, "0").padEnd(64, "0")}`,
    note,
  };
}

export interface FleetStore {
  snapshot: FleetSnapshot;
  events: HcsLedgerEvent[];
  now: number;
  epoch: number;
  agents: AgentState[];
  runEpoch: () => EpochResult;
  settleX402Hire: (agentId: string) => HcsLedgerEvent;
  runGuardrailSwap: (agentId: string, overCap: boolean) => GuardrailTx;
}

export interface EpochResult {
  pruned: string | null;
  spawned: string | null;
  events: HcsLedgerEvent[];
}

export interface GuardrailTx {
  allowed: boolean;
  txRef: string;
  network: "UNICHAIN_SEPOLIA";
  reason?: string;
  amount: string;
}

export function useFleet(): FleetStore {
  const initial = useMemo(() => generateLedger(), []);
  const [agents, setAgents] = useState<AgentState[]>(FLEET);
  const [epoch, setEpoch] = useState(DEMO_EPOCH);
  const [extraEvents, setExtraEvents] = useState<HcsLedgerEvent[]>([]);
  const [now, setNow] = useState(() => 1765000000 + 3600); // static first render = SSR value
  const rng = useRef(makeContinuationRng());
  const seqRef = useRef(4999);
  const lastTick = useRef(0);

  // Live tick — client only, seeded continuation.
  useEffect(() => {
    setNow(Math.floor(Date.now() / 1000));
    const id = setInterval(() => {
      const nowSeconds = Math.floor(Date.now() / 1000);
      setNow(nowSeconds);
      if (nowSeconds - lastTick.current < 2) return;
      lastTick.current = nowSeconds;
      seqRef.current += 1;
      const ev = nextLiveEvent(rng.current, agents, seqRef.current, nowSeconds);
      if (ev) setExtraEvents((prev) => [ev, ...prev].slice(0, 160));
    }, TICK_MS);
    return () => clearInterval(id);
  }, [agents]);

  const events = useMemo(() => {
    const merged = [...extraEvents, ...initial];
    return merged.sort((a, b) => b.ts - a.ts || b.seq - a.seq);
  }, [extraEvents, initial]);

  const snapshot = useMemo(() => computeFleetSnapshot(events), [events]);

  const runEpoch = useCallback((): EpochResult => {
    const computed = computeFleetSnapshot(generateLedger());
    const failing = computed.agents.find((s) => shouldPrune(s) && agents.find((a) => a.agentId === s.agent.agentId)?.status === "ACTIVE");
    const best = computed.agents
      .filter((s) => agents.find((a) => a.agentId === s.agent.agentId)?.status === "ACTIVE")
      .sort((a, b) => (a.netPnlMicroUsd > b.netPnlMicroUsd ? -1 : 1))[0];
    const nextEpoch = epoch + 1;
    const seqBase = (seqRef.current += 1);
    const newEvents: HcsLedgerEvent[] = [];
    let pruned: string | null = null;
    let spawned: string | null = null;

    if (failing) {
      pruned = failing.agent.agentId;
      newEvents.push({
        v: 1,
        seq: seqBase,
        ts: Math.floor(Date.now() / 1000),
        epoch: nextEpoch,
        agentId: failing.agent.agentId,
        kind: "EVOLUTION_PRUNE",
        amountMicroUsd: "0",
        counterparty: "treasury",
        txRef: `epoch${Math.floor(rng.current() * 1e12).toString(16)}`,
        txNetwork: "SEPOLIA",
        reasonHash: `0x${Math.floor(rng.current() * 1e16).toString(16).padEnd(64, "0")}`,
        note: "netPnl below survival floor — swept to treasury, Hook revoked, ENSv2 subname deleted",
      });
    }

    const activeCount = agents.filter((a) => a.status === "ACTIVE").length - (pruned ? 1 : 0);
    if (pruned && best && best.netPnlMicroUsd > 0n && activeCount < MAX_FLEET_SIZE) {
      const prefix = best.agent.agentId.split("-")[0];
      const nextNum = agents
        .filter((a) => a.agentId.startsWith(`${prefix}-`))
        .map((a) => Number(a.agentId.split("-")[1]) || 0)
        .reduce((m, n) => Math.max(m, n), 0) + 1;
      spawned = `${prefix}-0${nextNum}`;
      newEvents.push({
        v: 1,
        seq: seqBase + 1,
        ts: Math.floor(Date.now() / 1000),
        epoch: nextEpoch,
        agentId: spawned,
        kind: "EVOLUTION_SPAWN",
        amountMicroUsd: "0",
        counterparty: "treasury",
        txRef: `epoch${Math.floor(rng.current() * 1e12).toString(16)}`,
        txNetwork: "SEPOLIA",
        reasonHash: `0x${Math.floor(rng.current() * 1e16).toString(16).padEnd(64, "0")}`,
        note: `Spawned from ${best.agent.ensName}: quote price −5%, swap cap inherited, generation +1`,
      });
    }

    setExtraEvents((prev) => [...newEvents, ...prev].slice(0, 160));
    setAgents((prev) =>
      prev.map((a) => {
        if (pruned && a.agentId === pruned) return { ...a, status: "PRUNED", prunedEpoch: nextEpoch };
        if (spawned && a.agentId === spawned) {
          return {
            ...a,
            agentId: spawned,
            ensName: `${spawned}.darwindesk.eth`,
            status: "ACTIVE",
            generation: best!.agent.generation + 1,
            spawnedEpoch: nextEpoch,
            parent: best!.agent.ensName,
            x402QuotePriceMicroUsd: (best!.agent.x402QuotePriceMicroUsd * 95n) / 100n,
            maxSwapMicroUsd: best!.agent.maxSwapMicroUsd,
            strategyType: best!.agent.strategyType,
          };
        }
        return a;
      }),
    );
    setEpoch(nextEpoch);
    return { pruned, spawned, events: newEvents };
  }, [agents, epoch]);

  const settleX402Hire = useCallback((agentId: string): HcsLedgerEvent => {
    seqRef.current += 1;
    const agent = agents.find((a) => a.agentId === agentId)!;
    const ev: HcsLedgerEvent = {
      v: 1,
      seq: seqRef.current,
      ts: Math.floor(Date.now() / 1000),
      epoch,
      agentId,
      kind: "REVENUE_X402",
      amountMicroUsd: agent.x402QuotePriceMicroUsd.toString(),
      counterparty: "0.0.6644102",
      txRef: `hire${Math.floor(rng.current() * 1e12).toString(16)}`,
      txNetwork: "HEDERA_TESTNET",
      reasonHash: `0x${Math.floor(rng.current() * 1e16).toString(16).padEnd(64, "0")}`,
      note: "x402 risk quote — settled via Blocky402 facilitator",
    };
    setExtraEvents((prev) => [ev, ...prev].slice(0, 160));
    return ev;
  }, [agents, epoch]);

  const runGuardrailSwap = useCallback((agentId: string, overCap: boolean): GuardrailTx => {
    const agent = agents.find((a) => a.agentId === agentId)!;
    const capUsd = Number(agent.maxSwapMicroUsd) / 1_000_000;
    const requested = overCap ? capUsd * 2.4 : capUsd * 0.76;
    seqRef.current += 1;
    const tx: GuardrailTx = {
      allowed: !overCap,
      txRef: `hook${Math.floor(rng.current() * 1e12).toString(16)}`,
      network: "UNICHAIN_SEPOLIA",
      amount: requested.toFixed(2),
      reason: overCap
        ? `AgentCapExceeded(${agent.evmAddress}, ${requested.toFixed(2)}e6, ${agent.maxSwapMicroUsd})`
        : undefined,
    };
    return tx;
  }, [agents]);

  return { snapshot, events, now, epoch, agents, runEpoch, settleX402Hire, runGuardrailSwap };
}
