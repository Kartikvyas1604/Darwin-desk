// Authorizes the fleet on the AgentGuardHook and prepares guard-01 for a guarded swap.
// Dry run by default (reads + simulation only). Pass --send to broadcast. Secrets come from the environment only.
//   Run on the desk host:  sudo -u darwindesk bash -c 'set -a; . /etc/darwindesk/public.env; . /run/darwindesk/secrets.env; set +a; node scripts/authorize-fleet.ts [--send]'
import { readFileSync } from "node:fs";
import { createPublicClient, createWalletClient, http, maxUint256, namehash, parseAbi } from "viem";
import type { Address, Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";

const send = process.argv.includes("--send");
const need = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`${k} is not set`); return v; };
const hook = need("AGENT_GUARD_HOOK_ADDRESS") as Address;
const router = need("HOOK_TRUSTED_ROUTER") as Address;
const token0 = need("POOL_CURRENCY0") as Address;
const rpc = process.env.EVM_RPC_URL ?? "https://ethereum-sepolia-rpc.publicnode.com";
const owner = privateKeyToAccount(need("DESK_PRIVATE_KEY") as Hex);
const agentKeys = JSON.parse(need("AGENT_KEYS")) as Record<string, string>;
const agents = JSON.parse(readFileSync("./agents.json", "utf8")) as { agentId: string; ensName: string; evmAddress: Address; maxSwapMicroUsd?: string }[];

const pub = createPublicClient({ chain: sepolia, transport: http(rpc) });
const wallet = (account: ReturnType<typeof privateKeyToAccount>) => createWalletClient({ account, chain: sepolia, transport: http(rpc) });
const hookAbi = parseAbi([
  "function owner() view returns (address)",
  "function isAuthorized(address) view returns (bool)",
  "function setAgentPolicy(address agent, bytes32 ensNode, uint128 maxSwapAmount, uint128 dailyLimit, bool guardianOverride)",
]);
const tokenAbi = parseAbi([
  "function mint(address to, uint256 amt)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
]);

async function tx(label: string, req: any, w: ReturnType<typeof wallet>) {
  const { request } = await pub.simulateContract(req); // reverts here, before any broadcast
  if (!send) { console.log(`[dry-run] ${label}: simulation ok`); return; }
  const hash = await w.writeContract(request);
  const r = await pub.waitForTransactionReceipt({ hash });
  console.log(`${label}: ${r.status} https://sepolia.etherscan.io/tx/${hash}`);
  if (r.status !== "success") throw new Error(`${label} reverted`);
}

const hookOwner = await pub.readContract({ address: hook, abi: hookAbi, functionName: "owner" });
if (hookOwner.toLowerCase() !== owner.address.toLowerCase()) throw new Error(`DESK_PRIVATE_KEY (${owner.address}) is not the hook owner (${hookOwner})`);

for (const a of agents) {
  if (await pub.readContract({ address: hook, abi: hookAbi, functionName: "isAuthorized", args: [a.evmAddress] })) { console.log(`${a.agentId}: already authorized`); continue; }
  const cap = BigInt(a.maxSwapMicroUsd ?? "50000000"); // same default and 4x daily multiple the desk uses when it spawns an agent
  await tx(`setAgentPolicy ${a.agentId}`, { address: hook, abi: hookAbi, functionName: "setAgentPolicy", args: [a.evmAddress, namehash(a.ensName), cap, cap * 4n, false], account: owner }, wallet(owner));
}

// guard-01 pays for its own swap: it needs token0 and an allowance for the trusted router, both sent from its own key.
const g = agents.find((a) => a.agentId === "guard-01")!;
const gKey = agentKeys["guard-01"];
if (!gKey) throw new Error("AGENT_KEYS has no guard-01");
const guard = privateKeyToAccount((gKey.startsWith("0x") ? gKey : `0x${gKey}`) as Hex);
if (guard.address.toLowerCase() !== g.evmAddress.toLowerCase()) throw new Error("guard-01 key does not match agents.json");
const bal = await pub.readContract({ address: token0, abi: tokenAbi, functionName: "balanceOf", args: [g.evmAddress] });
if (bal < 10n ** 18n) await tx("mint token0 to guard-01", { address: token0, abi: tokenAbi, functionName: "mint", args: [g.evmAddress, 1000n * 10n ** 18n], account: guard }, wallet(guard));
const allow = await pub.readContract({ address: token0, abi: tokenAbi, functionName: "allowance", args: [g.evmAddress, router] });
if (allow < 10n ** 24n) await tx("approve router", { address: token0, abi: tokenAbi, functionName: "approve", args: [router, maxUint256], account: guard }, wallet(guard));
console.log(send ? "done" : "dry run finished; re-run with --send to broadcast");
