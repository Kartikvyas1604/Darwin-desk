import test from "node:test";
import assert from "node:assert/strict";
import { encodeAbiParameters } from "viem";
import { SaucerSwapMirrorPriceFeed } from "../src/runner/RiskDecisionEngine.ts";
import { UpstreamError } from "../src/guard.ts";

const result = encodeAbiParameters([{ type: "uint256" }, { type: "uint160" }, { type: "uint32" }, { type: "uint256" }], [1_000_000n, 0n, 0n, 0n]);
const mk = (f: typeof fetch) => new SaucerSwapMirrorPriceFeed({ mirrorUrl: "http://m/api/v1", network: "testnet", fetchImpl: f, now: () => 1 });

test("price feed: a transient 503 is retried and the quote succeeds", async () => {
  let n = 0;
  const f = (async () => (++n === 1 ? new Response("{}", { status: 503 }) : new Response(JSON.stringify({ result })))) as unknown as typeof fetch;
  const q = await mk(f).getQuote("HBAR-USDC");
  assert.equal(q.priceMicroUsd, 1_000_000n);
  assert.ok(n >= 3); // 1 failed + 2 successful quotes (unit and probe)
});

test("price feed: persistent 503 gives UpstreamError after 3 attempts", async () => {
  let n = 0;
  const f = (async () => { n++; return new Response("{}", { status: 503 }); }) as unknown as typeof fetch;
  await assert.rejects(() => mk(f).getQuote("HBAR-USDC"), UpstreamError);
  assert.equal(n, 3);
});
