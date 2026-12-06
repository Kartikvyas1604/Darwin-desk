import "server-only";
import { createPublicClient, http, namehash, parseAbi, zeroAddress, type Address } from "viem";
import { sepolia } from "viem/chains";
import type { EnsLookup } from "@/lib/ens-types";

/**
 * Live ENSv2 resolution on Sepolia, read straight from the registries:
 * ETHRegistry(parent label) -> subregistry -> getResolver(label) -> resolver.text(node, key).
 * No cached or configured records: every value shown comes from the chain.
 *
 * Note: viem's `getEnsText` through the ENSv2 entry point returned empty for these names when
 * we tested it, so we read the registry path directly. Addresses are the Sepolia ENSv2 devnet
 * deployment recorded in apps/desk-server/ENS_NOTES.md.
 */
const RPC_URL = process.env.SEPOLIA_RPC_URL ?? "https://ethereum-sepolia-rpc.publicnode.com";
const ETH_REGISTRY = (process.env.ENS_ETH_REGISTRY ?? "0x67b728a792e789a8978b30cf1b3b641f19354b43") as Address;
const KEYS = ["agent-context", "agent-endpoint[web]", "agent-endpoint[mcp]", "agent-endpoint[a2a]"] as const;
const TTL_MS = 30_000;

const client = createPublicClient({ chain: sepolia, transport: http(RPC_URL, { timeout: 8_000 }) });
const ethRegistryAbi = parseAbi(["function getSubregistry(string label) view returns (address)"]);
const subregistryAbi = parseAbi(["function getResolver(string label) view returns (address)"]);
const resolverAbi = parseAbi([
  "function text(bytes32 node, string key) view returns (string)",
  "function addr(bytes32 node) view returns (address)",
]);

const cache = new Map<string, { at: number; value: EnsLookup }>();

export async function resolveAgentEns(ensName: string): Promise<EnsLookup> {
  const hit = cache.get(ensName);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = await lookup(ensName);
  if (value.status !== "error") cache.set(ensName, { at: Date.now(), value });
  return value;
}

async function lookup(ensName: string): Promise<EnsLookup> {
  const parts = ensName.toLowerCase().split(".");
  if (parts.length !== 3 || parts[2] !== "eth") return { status: "error", message: `unsupported name ${ensName}` };
  const [label, parentLabel] = parts as [string, string, string];
  try {
    const subregistry = await client.readContract({
      address: ETH_REGISTRY, abi: ethRegistryAbi, functionName: "getSubregistry", args: [parentLabel],
    });
    if (subregistry === zeroAddress) return { status: "not-registered" };
    const resolver = await client.readContract({
      address: subregistry, abi: subregistryAbi, functionName: "getResolver", args: [label],
    });
    if (resolver === zeroAddress) return { status: "not-registered" };
    const node = namehash(ensName);
    const values = await Promise.all(
      KEYS.map((key) => client.readContract({ address: resolver, abi: resolverAbi, functionName: "text", args: [node, key] })),
    );
    const evm = await client.readContract({ address: resolver, abi: resolverAbi, functionName: "addr", args: [node] }).catch(() => zeroAddress);
    const records = [
      ...(evm !== zeroAddress ? [{ key: "addr (EVM)", value: evm as string }] : []),
      ...KEYS.map((key, i) => ({ key: key as string, value: values[i] ?? "" })).filter((r) => r.value !== ""),
    ];
    return { status: "resolved", resolver, subregistry, records };
  } catch (e) {
    return { status: "error", message: (e as Error).message.split("\n")[0]!.slice(0, 160) };
  }
}
