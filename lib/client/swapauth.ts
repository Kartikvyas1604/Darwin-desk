"use client";

import { HOOK_POLICY } from "@/lib/fleet-meta";
import { SEPOLIA_CHAIN_ID } from "@/hooks/use-wallet";

/**
 * Builds the exact EIP-712 typed data AgentGuardHook v2 expects in hookData:
 * SWAP_AUTH_TYPEHASH = SwapAuth(address agent,address router,bytes32 poolId,
 * bool zeroForOne,int256 amountSpecified,uint160 sqrtPriceLimitX96,
 * uint256 nonce,uint256 deadline). Signing happens in the connected wallet;
 * the hook recovers the signer onchain.
 */

// Minimum sqrt price ratio limit (script convention): 4295128739 + 1.
export const MIN_SQRT_X96 = 4295128740n;

export interface SwapAuthParams {
  agent: string; // connected wallet — the hook checks signer == agent
  router: string;
  poolId: string; // 0x + 64 hex
  zeroForOne: boolean;
  amountSpecified: bigint; // negative = exact input
  nonce: bigint;
  deadline: bigint; // unix seconds, ≤ 300s ahead per the hook
}

export function swapAuthTypedData(params: SwapAuthParams) {
  return {
    domain: {
      name: "AgentGuardHook",
      version: "1",
      chainId: SEPOLIA_CHAIN_ID,
      verifyingContract: HOOK_POLICY.hookAddress as `0x${string}`,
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
    primaryType: "SwapAuth" as const,
    message: {
      agent: params.agent as `0x${string}`,
      router: params.router as `0x${string}`,
      poolId: params.poolId as `0x${string}`,
      zeroForOne: params.zeroForOne,
      amountSpecified: params.amountSpecified,
      sqrtPriceLimitX96: MIN_SQRT_X96,
      nonce: params.nonce,
      deadline: params.deadline,
    },
  };
}

/** ABI-encodes hookData exactly as the demo script does. */
export function encodeHookData(params: SwapAuthParams, signature: string): string {
  const hex = (n: bigint, bytes: number) => n.toString(16).padStart(bytes * 2, "0");
  const agentWord = params.agent.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const routerWord = params.router.toLowerCase().replace(/^0x/, "").padStart(64, "0");
  const poolWord = params.poolId.toLowerCase().replace(/^0x/, "");
  const zeroForOneWord = (params.zeroForOne ? "1" : "0").padStart(64, "0");
  // int256 negative → two's complement
  const amountWord = params.amountSpecified < 0n
    ? (params.amountSpecified + (1n << 256n)).toString(16).padStart(64, "0")
    : params.amountSpecified.toString(16).padStart(64, "0");
  const sqrtWord = hex(MIN_SQRT_X96, 32);
  const nonceWord = hex(params.nonce, 32);
  const deadlineWord = hex(params.deadline, 32);
  const sig = signature.replace(/^0x/, "");
  const sigLenWord = hex(BigInt(sig.length / 2), 32);
  return `0x${agentWord}${routerWord}${poolWord}${zeroForOneWord}${amountWord}${sqrtWord}${nonceWord}${deadlineWord}${sigLenWord}${sig}`;
}

export async function signSwapAuth(
  provider: { request(args: { method: string; params?: unknown[] }): Promise<unknown> },
  address: string,
  params: SwapAuthParams,
): Promise<string> {
  const typedData = swapAuthTypedData(params);
  return (await provider.request({
    method: "eth_signTypedData_v4",
    params: [address, JSON.stringify(typedData)],
  })) as string;
}
