import test from "node:test";
import assert from "node:assert/strict";
import { RiskDecisionEngine, evaluate } from "../src/runner/RiskDecisionEngine.ts";
import { GeminiExplainer } from "../src/runner/GeminiExplainer.ts";
import type { PriceFeed, PriceQuote } from "../src/runner/RiskDecisionEngine.ts";

const quote: PriceQuote = { pair: "HBAR-USDC", source: "t", priceMicroUsd: 90_000n, probeImpactBps: 400n, asOf: 1 };
const feed: PriceFeed = { getQuote: async () => quote };
const ok = (text: string) => (async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }))) as unknown as typeof fetch;

test("llm: rationale is attached and hashed; numbers stay rule-based", async () => {
  let seen: { url: string; key: string | null } | undefined;
  const f = (async (u: string, init: any) => { seen = { url: u, key: new Headers(init.headers).get("x-goog-api-key") }; return ok("Impact is moderate.")(u, init); }) as unknown as typeof fetch;
  const d = await new RiskDecisionEngine(feed, new GeminiExplainer({ apiKey: "k", model: "m", fetchImpl: f })).decide("HBAR-USDC");
  const base = evaluate(quote);
  assert.equal(d.llm?.text, "Impact is moderate.");
  assert.equal(d.riskScore, base.riskScore);
  assert.equal(d.recommendedMaxSlippageBps, base.recommendedMaxSlippageBps);
  assert.notEqual(d.reasonHash, base.reasonHash); // the text is part of what is hashed
  assert.ok(seen!.url.endsWith("/models/m:generateContent") && seen!.key === "k");
});

test("llm: any failure falls back to the unchanged rule-based decision", async () => {
  for (const f of [(async () => new Response("no", { status: 500 })) as unknown as typeof fetch, (async () => { throw new Error("net"); }) as unknown as typeof fetch, ok("   ")]) {
    const d = await new RiskDecisionEngine(feed, new GeminiExplainer({ apiKey: "k", fetchImpl: f })).decide("HBAR-USDC");
    assert.deepEqual(d, evaluate(quote));
  }
});

test("llm: same inputs are served from cache (one API call)", async () => {
  let n = 0;
  const f = (async () => { n++; return ok("x")("", {}); }) as unknown as typeof fetch;
  const e = new RiskDecisionEngine(feed, new GeminiExplainer({ apiKey: "k", fetchImpl: f }));
  await e.decide("HBAR-USDC"); await e.decide("HBAR-USDC");
  assert.equal(n, 1);
});

test("llm: one retry on 503 then success", async () => {
  let n = 0;
  const f = (async () => (++n === 1 ? new Response("busy", { status: 503 }) : ok("fine")("", {}))) as unknown as typeof fetch;
  const d = await new RiskDecisionEngine(feed, new GeminiExplainer({ apiKey: "k", fetchImpl: f })).decide("HBAR-USDC");
  assert.equal(n, 2);
  assert.equal(d.llm?.text, "fine");
});
