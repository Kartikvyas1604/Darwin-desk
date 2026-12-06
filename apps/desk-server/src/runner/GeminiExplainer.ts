import type { RiskDecision } from "./RiskDecisionEngine.ts";

export interface LlmRationale { model: string; text: string }
/** Swap-in point for another model. Returns null on any failure: the caller keeps the rule-based decision. */
export interface DecisionExplainer { explain(d: Omit<RiskDecision, "reasonHash" | "llm">): Promise<LlmRationale | null> }

/**
 * Asks Gemini to write a short rationale for a decision the rules already made. It never changes the
 * numbers: the rule engine stays the source of truth and the text is hashed into reasonHash next to them.
 */
export class GeminiExplainer implements DecisionExplainer {
  private readonly o: { apiKey: string; model: string; baseUrl: string; timeoutMs: number; fetchImpl: typeof fetch };
  private readonly cache = new Map<string, { at: number; v: LlmRationale }>();
  constructor(o: { apiKey: string; model?: string; baseUrl?: string; timeoutMs?: number; fetchImpl?: typeof fetch }) {
    this.o = { model: "gemini-3.5-flash-lite", baseUrl: "https://generativelanguage.googleapis.com/v1beta", timeoutMs: 12_000, fetchImpl: fetch, ...stripUndefined(o) };
  }
  async explain(d: Omit<RiskDecision, "reasonHash" | "llm">): Promise<LlmRationale | null> {
    const key = JSON.stringify([d.pair, d.riskScore, d.recommendedMaxSlippageBps, d.liquidationRisk, d.inputs.priceMicroUsd, d.inputs.probeImpactBps]);
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < 60_000) return hit.v; // same inputs, same text: no repeat call per paid quote
    const prompt =
      `You are the risk analyst of an autonomous DeFi agent on Hedera. A rule engine produced this decision for ${d.pair}:\n` +
      `${JSON.stringify({ riskScore: d.riskScore, liquidationRisk: d.liquidationRisk, recommendedMaxSlippageBps: d.recommendedMaxSlippageBps, priceMicroUsd: d.inputs.priceMicroUsd, probeImpactBps: d.inputs.probeImpactBps })}\n` +
      `Write at most two sentences explaining, from these numbers only, why this slippage cap and risk level fit. ` +
      `Do not give new numbers, do not give financial advice, no markdown.`;
    try {
      const call = () => this.o.fetchImpl(`${this.o.baseUrl}/models/${this.o.model}:generateContent`, {
        method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": this.o.apiKey }, signal: AbortSignal.timeout(this.o.timeoutMs),
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens: 400 } }),
      });
      let res = await call();
      if (res.status === 503 || res.status === 429) { await new Promise((r) => setTimeout(r, 1_000)); res = await call(); } // overloaded: one retry
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const j: any = await res.json();
      const text = String((j?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p?.text ?? "").join("")).trim().slice(0, 500);
      if (!text) throw new Error("empty response");
      const v = { model: this.o.model, text };
      this.cache.set(key, { at: Date.now(), v });
      return v;
    } catch (e) {
      console.error(JSON.stringify({ evt: "llm_explain_failed", error: (e as Error).message })); // never log the key or prompt
      return null;
    }
  }
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}
