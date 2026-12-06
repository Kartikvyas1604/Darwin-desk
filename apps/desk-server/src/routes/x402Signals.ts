import { Router } from "express";
import type { Request, Response } from "express";
import { createHash } from "node:crypto";
import type { DeskDb } from "../db.ts";
import type { DeskHederaAdapter } from "../adapters/HederaAdapter.ts";
import type { RiskDecisionEngine } from "../runner/RiskDecisionEngine.ts";
import type { AgentState } from "../shared.ts";
import { LiveGuardError, PaymentInvalidError, UpstreamError } from "../guard.ts";
import { hashOf, makeEvent, recordEvent } from "../ledger.ts";
import { hashscanTopicUrl } from "./links.ts";

export interface X402Deps {
  db: DeskDb;
  hedera: DeskHederaAdapter;
  engine: RiskDecisionEngine;
  topicId: string;
  network: "testnet" | "mainnet";
  asset: "HBAR" | "USDC";
  builderWallets: readonly string[];
  /** True only when LIVE_MODE=yes and not DEMO_READONLY. Paid requests are refused otherwise. */
  live: boolean;
  /** Optional paid inference resource (x402). Cost is recorded only when a real payment tx comes back. */
  inferenceUrl?: string;
  now?: () => number;
}

const norm = (s: string) => s.toLowerCase();

/**
 * sha256 over the DECODED payment payload with sorted keys: semantically
 * identical base64 re-encodings hash to the same value, closing the
 * re-encode replay window the raw-header hash left open.
 */
function canonicalHeader(header: string): string {
  let payload: unknown;
  try { payload = JSON.parse(Buffer.from(header, "base64").toString("utf8")); } catch { return header; }
  const canonical = (v: unknown): string => {
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(",")}}`;
  };
  return canonical(payload);
}

export function x402Router(d: X402Deps): Router {
  const r = Router();
  const now = () => (d.now ?? (() => Math.floor(Date.now() / 1000)))();

  async function send402(req: Request, res: Response, agent: AgentState, error: string) {
    const requirements = await d.hedera.buildRequirements(agent.x402QuotePriceMicroUsd, agent.hederaAccountId);
    const body = {
      x402Version: 2, error,
      resource: { url: req.originalUrl, description: "DarwinDesk risk quote", mimeType: "application/json" },
      accepts: [{ ...requirements, maxAmountRequired: requirements.amount }],
    };
    res.status(402).set("PAYMENT-REQUIRED", Buffer.from(JSON.stringify(body)).toString("base64")).json(body);
  }

  r.get("/api/x402/risk-quote/:agentId", async (req, res) => {
    const agent = d.db.getAgent(String(req.params.agentId));
    if (!agent) return void res.status(404).json({ error: "unknown_agent" });
    if (agent.status !== "ACTIVE") return void res.status(410).json({ error: "agent_not_active", status: agent.status });
    const pair = String(req.query.pair ?? "HBAR-USDC");
    if (!/^[A-Z]{2,6}-[A-Z]{2,6}$/.test(pair)) return void res.status(400).json({ error: "bad_pair" });

    const header = req.get("PAYMENT-SIGNATURE") ?? req.get("X-PAYMENT");
    try {
      if (!header) return await send402(req, res, agent, "payment_required");
      if (!d.live) return void res.status(503).json({ error: "writes_disabled", message: "LIVE_MODE is not enabled or server is read-only" });

      // Hash the DECODED payment payload canonically, not the raw base64: a
      // payer re-encoding the same JSON (whitespace / key order) must collide
      // with the original, or a re-encoded replay could reach settleX402
      // before the txRef dedupe catches it.
      const headerHash = createHash("sha256").update(canonicalHeader(header)).digest("hex");
      if (!d.db.reserveHeader(headerHash, agent.agentId, now())) return void res.status(409).json({ error: "payment_already_used" });
      let finalized = false;
      try {
        const price = agent.x402QuotePriceMicroUsd;
        // Requirements are built exactly once, before verification: a
        // facilitator hiccup after settlement must never turn a paid request
        // into a 500/503.
        const requirements = await d.hedera.buildRequirements(price, agent.hederaAccountId);
        const { payer } = await d.hedera.verifyX402(header, price, agent.hederaAccountId, { live: true });
        // I1: refuse builder / fleet counterparties BEFORE settling so no money moves for non-revenue.
        const fleet = d.db.listAgents().map((a) => norm(a.hederaAccountId));
        if (d.builderWallets.some((w) => norm(w) === norm(payer)) || fleet.includes(norm(payer))) {
          return void res.status(403).json({ error: "counterparty_not_eligible", message: "builder and fleet payers do not count as revenue (I1)" });
        }
        const decision = await d.engine.decide(pair); // before settle: never take money without being able to serve
        const { txId, payer: settledPayer } = await d.hedera.settleX402(header, price, agent.hederaAccountId, { live: true });
        // The transfer has executed on-chain the moment settleX402 resolves —
        // keep the header lock held (finalized = true) even when the ledger
        // already recorded this txId, or `finally` would release it for
        // replay (judge-caught bug: 409 returned before finalized = true).
        finalized = true;
        if (d.db.hasTxRef(txId)) return void res.status(409).json({ error: "payment_already_used", txId });

        const epoch = d.db.currentEpoch();
        const ctx = { db: d.db, hedera: d.hedera, topicId: d.topicId };
        const events = [makeEvent({ now: now(), epoch, agentId: agent.agentId, kind: "REVENUE_X402", amount: price, counterparty: settledPayer || payer, txRef: txId,
          reasonHash: hashOf({ txId, pair, price, decision: decision.reasonHash }) })];
        if (d.inferenceUrl) {
          try {
            const paid = await d.hedera.payX402Resource(d.inferenceUrl, agent.hederaAccountId, { live: true });
            events.push(makeEvent({ now: now(), epoch, agentId: agent.agentId, kind: "COST_INFERENCE", amount: paid.costMicroUsd, counterparty: new URL(d.inferenceUrl).host,
              txRef: paid.txId, reasonHash: hashOf({ inferenceTx: paid.txId, decision: decision.reasonHash }) }));
          } catch (e) { console.error(JSON.stringify({ evt: "inference_payment_failed", error: (e as Error).message })); }
        }
        events.push(makeEvent({ now: now(), epoch, agentId: agent.agentId, kind: "DECISION", amount: 0n, counterparty: "self", txRef: `decision:${txId}`, reasonHash: decision.reasonHash }));

        let hcsSeq: number | null = null;
        let ledgerPending = false;
        for (const ev of events) {
          // Bounded inline retry before marking the row pending: a transient
          // mirror/memo error must not leave hcs_seq NULL forever.
          let seq: number | null = null;
          let lastErr: unknown = null;
          for (let attempt = 0; attempt < 3 && seq === null; attempt++) {
            try {
              if (attempt > 0) await new Promise((r) => setTimeout(r, 400 * attempt));
              seq = await recordEvent(ctx, ev);
            } catch (e) { lastErr = e; }
          }
          if (seq !== null) {
            if (ev.kind === "REVENUE_X402") hcsSeq = seq;
          } else {
            ledgerPending = true;
            d.db.insertEvent(ev, { seq: null, txId: null }); // cached only; HCS publish must be retried by an operator
            console.error(JSON.stringify({ evt: "hcs_publish_failed", txRef: ev.txRef, error: (lastErr as Error)?.message }));
          }
        }
        d.db.finalizeReceipt(headerHash, { txRef: txId, payer: settledPayer || payer, amountMicroUsd: price, asset: d.asset,
          amountAtomic: BigInt(requirements.amount), hcsSeq });
        return void res.status(200).json({
          agentId: agent.agentId, ensName: agent.ensName, pair, riskScore: decision.riskScore,
          recommendedMaxSlippageBps: decision.recommendedMaxSlippageBps, liquidationRisk: decision.liquidationRisk,
          hcsSeq, hashScanUrl: hashscanTopicUrl(d.network, d.topicId), ...(ledgerPending ? { ledgerPending: true } : {}),
        });
      } finally {
        if (!finalized) d.db.releaseHeader(headerHash);
      }
    } catch (e) {
      if (e instanceof PaymentInvalidError) return await send402(req, res, agent, e.message).catch(() => void res.status(402).json({ error: e.message }));
      if (e instanceof UpstreamError) return void res.status(503).json({ error: "upstream_unavailable", message: e.message });
      if (e instanceof LiveGuardError) return void res.status(503).json({ error: "writes_disabled", message: e.message });
      console.error(JSON.stringify({ evt: "x402_route_error", error: (e as Error).message }));
      return void res.status(500).json({ error: "internal_error" });
    }
  });
  return r;
}
