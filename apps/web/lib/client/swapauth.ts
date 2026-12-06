"use client";

import { HOOK_POLICY } from "@/lib/fleet-meta";
import { SEPOLIA_CHAIN_ID } from "@/hooks/use-wallet";

/**
 * Builds the exact EIP-712 typed data AgentGuardHook v2 expects to recover:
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

/** All bigint values serializable for eth_signTypedData_v4's JSON payload. */
export function swapAuthTypedDataJSON(params: SwapAuthParams): string {
  const typedData = {
    domain: {
      name: "AgentGuardHook",
      version: "1",
      chainId: SEPOLIA_CHAIN_ID,
      verifyingContract: HOOK_POLICY.hookAddress,
    },
    types: {
      EIP712Domain: [
        { name: "name", type: "string" },
        { name: "version", type: "string" },
        { name: "chainId", type: "uint256" },
        { name: "verifyingContract", type: "address" },
      ],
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
      agent: params.agent,
      router: params.router,
      poolId: params.poolId,
      zeroForOne: params.zeroForOne,
      amountSpecified: params.amountSpecified.toString(), // JSON-safe
      sqrtPriceLimitX96: MIN_SQRT_X96.toString(), // JSON-safe
      nonce: params.nonce.toString(), // JSON-safe
      deadline: params.deadline.toString(), // JSON-safe
    },
  };
  return JSON.stringify(typedData);
}

/**
 * ABI-encodes hookData exactly as AgentGuardHook.sol:239 decodes it:
 * abi.decode(hookData, (address agent, uint256 deadline, uint256 nonce, bytes signature))
 */
export function encodeHookData(params: SwapAuthParams, signature: string): string {
  const clean = signature.replace(/^0x/, "");
  const words = [
    params.agent.toLowerCase().replace(/^0x/, "").padStart(64, "0"), // address
    params.deadline.toString(16).padStart(64, "0"), // uint256 deadline
    params.nonce.toString(16).padStart(64, "0"), // uint256 nonce
    (Math.floor(clean.length / 2)).toString(16).padStart(64, "0"), // bytes length
    clean, // bytes data (padded to word boundary by the ABI rule below)
  ];
  // ABI dynamic bytes: data is zero-padded to a 32-byte boundary
  const dataPadded = clean.padEnd(Math.ceil(clean.length / 64) * 64, "0");
  words[words.length - 1] = dataPadded;
  return `0x${words.join("")}`;
}

export async function signSwapAuth(
  provider: { request(args: { method: string; params?: unknown[] }): Promise<unknown> },
  address: string,
  params: SwapAuthParams,
): Promise<string> {
  const typedDataJson = swapAuthTypedDataJSON(params);
  return (await provider.request({
    method: "eth_signTypedData_v4",
    params: [address, typedDataJson],
  })) as string;
}
