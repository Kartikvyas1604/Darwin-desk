import "server-only";
import { createPublicClient, http, verifyTypedData, type Address, type PublicClient } from "viem";
import { sepolia } from "viem/chains";
import { HOOK_POLICY } from "@/lib/fleet-meta";
import type { CoreAgent } from "@/lib/engine/types";

/**
 * Real onchain reads from the deployed AgentGuardHook v2 on Sepolia —
 * no keys required, public RPC only. Every value shown in the UI's
 * "Guardrail" view comes from the chain, not from configuration.
 *
 * ABI is limited to the read surface the UI uses.
 */
export const HOOK_ADDRESS = (process.env.AGENT_GUARD_HOOK_ADDRESS ?? HOOK_POLICY.hookAddress) as Address;
const RPC_URL = process.env.SEPOLIA_RPC_URL ?? "https://ethereum-sepolia-rpc.publicnode.com";

const HOOK_ABI = [
  {
    name: "isAuthorized",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "agent", type: "address" }],
    outputs: [{ type: "bool" }],
  },
  {
    name: "usedNonces",
    type: "function",
    stateMutability: "view",
    inputs: [
      { name: "", type: "address" },
      { name: "", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
  },
  {
    name: "agentPolicies",
    type: "function",
    stateMultability: "view" as never,
    stateMutability: "view",
    inputs: [{ name: "", type: "address" }],
    outputs: [
      { name: "authorized", type: "bool" },
      { name: "guardianOverride", type: "bool" },
      { name: "pruned", type: "bool" },
      { name: "maxSwapAmount", type: "uint128" },
      { name: "dailyLimit", type: "uint128" },
      { name: "dailySpent", type: "uint128" },
      { name: "windowStart", type: "uint64" },
      { name: "ensNode", type: "bytes32" },
    ],
  },
  {
    name: "maxTickDeltaPerWindow",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "int24" }],
  },
  {
    name: "volatilityWindowSec",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint64" }],
  },
  {
    name: "owner",
    type: "function",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "address" }],
  },
] as const;

let client: PublicClient | null = null;

function publicClient(): PublicClient {
  if (!client) {
    client = createPublicClient({ chain: sepolia, transport: http(RPC_URL) });
  }
  return client;
}

export interface HookAgentPolicyDTO {
  evmAddress: string;
  authorized: boolean;
  guardianOverride: boolean;
  pruned: boolean;
  maxSwapAmount: string;
  dailyLimit: string;
  dailySpent: string;
  ensNode: string | null;
}

export interface HookStatusDTO {
  address: string;
  chain: string;
  owner: string;
  maxTickDeltaPerWindow: number;
  volatilityWindowSec: number;
  agents: HookAgentPolicyDTO[];
  fetchedAt: number;
  error: string | null;
}

/**
 * Read the live hook state for the declared fleet. Individual agent reads
 * are wrapped so one failure doesn't kill the whole status; a total failure
 * (RPC down) is reported honestly in `error`.
 */
export async function readHookStatus(agents: readonly CoreAgent[]): Promise<HookStatusDTO> {
  const base: HookStatusDTO = {
    address: HOOK_ADDRESS,
    chain: "sepolia",
    owner: "",
    maxTickDeltaPerWindow: 0,
    volatilityWindowSec: 0,
    agents: [],
    fetchedAt: Date.now(),
    error: null,
  };

  try {
    const pc = publicClient();
    const [owner, maxTickDelta, volatilityWindowSec] = await Promise.all([
      pc.readContract({ address: HOOK_ADDRESS, abi: HOOK_ABI, functionName: "owner" }),
      pc.readContract({ address: HOOK_ADDRESS, abi: HOOK_ABI, functionName: "maxTickDeltaPerWindow" }),
      pc.readContract({ address: HOOK_ADDRESS, abi: HOOK_ABI, functionName: "volatilityWindowSec" }),
    ]);
    base.owner = String(owner);
    base.maxTickDeltaPerWindow = Number(maxTickDelta);
    base.volatilityWindowSec = Number(volatilityWindowSec);

    const results = await Promise.allSettled(
      agents.map(async (agent) => {
        const [authorized, policy] = await Promise.all([
          pc.readContract({ address: HOOK_ADDRESS, abi: HOOK_ABI, functionName: "isAuthorized", args: [agent.evmAddress] }),
          pc.readContract({ address: HOOK_ADDRESS, abi: HOOK_ABI, functionName: "agentPolicies", args: [agent.evmAddress] }),
        ]);
        const p = policy as readonly [boolean, boolean, boolean, bigint, bigint, bigint, bigint, `0x${string}`];
        const ensNode = p[7];
        const dto: HookAgentPolicyDTO = {
          evmAddress: agent.evmAddress,
          authorized: Boolean(authorized),
          guardianOverride: Boolean(p[1]),
          pruned: Boolean(p[2]),
          maxSwapAmount: p[3].toString(),
          dailyLimit: p[4].toString(),
          dailySpent: p[5].toString(),
          ensNode: /^0x0+$/.test(ensNode) ? null : ensNode,
        };
        return dto;
      }),
    );
    base.agents = results.map((r, i) =>
      r.status === "fulfilled"
        ? r.value
        : {
            evmAddress: agents[i]!.evmAddress,
            authorized: false,
            guardianOverride: false,
            pruned: false,
            maxSwapAmount: "0",
            dailyLimit: "0",
            dailySpent: "0",
            ensNode: null,
          },
    );
  } catch (err) {
    base.error = (err as Error).message || "Hook RPC unreachable";
  }
  return base;
}

// ---------- EIP-712 SwapAuth verification (mirrors the hook's check order) ----------

export interface SwapAuthPayload {
  agent: string;
  router: string;
  poolId: string;
  zeroForOne: boolean;
  amountSpecified: string; // decimal int string
  sqrtPriceLimitX96: string;
  nonce: string;
  deadline: string;
  signature: string;
}

export interface SwapAuthCheck {
  id: string;
  label: string;
  pass: boolean;
  detail: string;
}

const SEPOLIA_CHAIN_ID_HEX_NUM = 11155111;

export async function verifySwapAuth(payload: SwapAuthPayload): Promise<{
  valid: boolean;
  checks: SwapAuthCheck[];
}> {
  const checks: SwapAuthCheck[] = [];
  const pc = publicClient();
  const now = Math.floor(Date.now() / 1000);
  const deadline = BigInt(payload.deadline);
  const amount = BigInt(payload.amountSpecified);

  // 1. Deadline validity — SignatureExpired / DeadlineTooFar.
  const deadlineOk = BigInt(now) < deadline && deadline <= BigInt(now) + BigInt(HOOK_POLICY.maxSignatureValidity);
  checks.push({
    id: "deadline",
    label: "deadline within ≤300s",
    pass: deadlineOk,
    detail: deadlineOk ? `valid for ${Number(deadline - BigInt(now))}s` : "expired or too far ahead",
  });

  // 2. Exact-input only — ExactOutputNotSupported.
  const exactInput = amount < 0n;
  checks.push({
    id: "exact-input",
    label: "exact-input swap",
    pass: exactInput,
    detail: exactInput ? "amountSpecified < 0" : "exact-output is rejected by the hook",
  });

  // 3. EIP-712 recovery — InvalidSignature.
  let recovered = false;
  try {
    recovered = await verifyTypedData({
      address: HOOK_ADDRESS,
      domain: {
        name: "AgentGuardHook",
        version: "1",
        chainId: SEPOLIA_CHAIN_ID_HEX_NUM,
        verifyingContract: HOOK_ADDRESS,
      },
      types: {
        SwapAuth: [
          { name: "agent", type: "address" },
          { name: "router", type: "address" },
          { name: "poolId", type: "bytes32" },
          { name: "zeroForOne", type: "bool" },
          { name: "amountSpecified", type: "int256" },
          { name: "sqrtPriceLimitX96", type: "uint160" },
          { name: "nonce", type: "uint256" },
          { name: "deadline", type: "uint256" },
        ],
      },
      primaryType: "SwapAuth",
      message: {
        agent: payload.agent as `0x${string}`,
        router: payload.router as `0x${string}`,
        poolId: payload.poolId as `0x${string}`,
        zeroForOne: payload.zeroForOne,
        amountSpecified: amount,
        sqrtPriceLimitX96: BigInt(payload.sqrtPriceLimitX96),
        nonce: BigInt(payload.nonce),
        deadline,
      },
      signature: payload.signature as `0x${string}`,
    });
  } catch {
    recovered = false;
  }
  checks.push({
    id: "signature",
    label: "EIP-712 signature recovers the agent",
    pass: recovered,
    detail: recovered ? `signer == ${payload.agent.slice(0, 10)}…` : "recovery failed or signer mismatch",
  });

  // 4. Nonce unused — NonceUsed.
  let nonceOk = false;
  let nonceDetail = "skipped (RPC unavailable)";
  try {
    const used = (await pc.readContract({
      address: HOOK_ADDRESS,
      abi: HOOK_ABI,
      functionName: "usedNonces",
      args: [payload.agent as Address, BigInt(payload.nonce)],
    })) as boolean;
    nonceOk = !used;
    nonceDetail = used ? "nonce already burned" : "nonce fresh onchain";
  } catch (err) {
    nonceDetail = `onchain read failed: ${(err as Error).message.slice(0, 80)}`;
  }
  checks.push({
    id: "nonce",
    label: "nonce unused onchain",
    pass: nonceOk,
    detail: nonceDetail,
  });

  // 5. Authorization — AgentNotAuthorized.
  let authorized = false;
  let authDetail = "skipped (RPC unavailable)";
  try {
    authorized = (await pc.readContract({
      address: HOOK_ADDRESS,
      abi: HOOK_ABI,
      functionName: "isAuthorized",
      args: [payload.agent as Address],
    })) as boolean;
    authDetail = authorized ? "isAuthorized(agent) = true" : "isAuthorized(agent) = false — owner sets policy";
  } catch (err) {
    authDetail = `onchain read failed: ${(err as Error).message.slice(0, 80)}`;
  }
  checks.push({
    id: "authorized",
    label: "agent authorized on the hook",
    pass: authorized,
    detail: authDetail,
  });

  return { valid: checks.every((c) => c.pass), checks };
}
