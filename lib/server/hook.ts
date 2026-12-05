import "server-only";
import { createPublicClient, http, type Address, type PublicClient } from "viem";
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
