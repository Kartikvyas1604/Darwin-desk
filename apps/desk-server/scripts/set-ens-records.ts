// Sets the ENS records each agent name can truthfully publish: its EVM address (addr) and its web page
// (ENSIP-26 `agent-endpoint[web]`). It does NOT set mcp/a2a endpoints: this project runs neither an MCP nor an A2A server.
// Dry run by default (simulation only). Pass --send to broadcast. Secrets come from the environment only.
//   Run on the desk host:  sudo -u darwindesk bash -c 'set -a; . /etc/darwindesk/public.env; . /run/darwindesk/secrets.env; set +a; node scripts/set-ens-records.ts [--send]'
import { readFileSync } from "node:fs";
import { createPublicClient, createWalletClient, http, namehash, parseAbi } from "viem";
import type { Address, Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";

const send = process.argv.includes("--send");
const need = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`${k} is not set`); return v; };
const resolver = (process.env.ENS_PERMISSIONED_RESOLVER ?? need("ENS_PUBLIC_RESOLVER")) as Address;
const webBase = process.env.WEB_BASE_URL ?? "https://darwin-desk-1.vercel.app";
const rpc = process.env.EVM_RPC_URL ?? "https://ethereum-sepolia-rpc.publicnode.com";
const desk = privateKeyToAccount(need("DESK_PRIVATE_KEY") as Hex);
const agents = JSON.parse(readFileSync("./agents.json", "utf8")) as { agentId: string; ensName: string; evmAddress: Address }[];

const pub = createPublicClient({ chain: sepolia, transport: http(rpc) });
const wallet = createWalletClient({ account: desk, chain: sepolia, transport: http(rpc) });
const abi = parseAbi([
  "function setAddr(bytes32 node, address addr)",
  "function addr(bytes32 node) view returns (address)",
  "function setText(bytes32 node, string key, string value)",
  "function text(bytes32 node, string key) view returns (string)",
]);

async function tx(label: string, functionName: "setAddr" | "setText", args: any[]) {
  try {
    const { request } = await pub.simulateContract({ address: resolver, abi, functionName, args, account: desk } as any); // reverts here, before any broadcast
    if (!send) { console.log(`[dry-run] ${label}: simulation ok`); return; }
    const hash = await wallet.writeContract(request as any);
    const r = await pub.waitForTransactionReceipt({ hash });
    console.log(`${label}: ${r.status} https://sepolia.etherscan.io/tx/${hash}`);
  } catch (e) {
    console.log(`${label}: FAILED ${(e as Error).message.split("\n")[0]!.slice(0, 200)}`); // report and carry on with the next record
  }
}

for (const a of agents) {
  const node = namehash(a.ensName);
  const addrNow = await pub.readContract({ address: resolver, abi, functionName: "addr", args: [node] }).catch(() => null);
  if (addrNow?.toLowerCase() !== a.evmAddress.toLowerCase()) await tx(`setAddr ${a.ensName}`, "setAddr", [node, a.evmAddress]);
  else console.log(`${a.ensName}: addr already set`);
  const key = "agent-endpoint[web]";
  const url = `${webBase}/agents/${a.agentId}`;
  const textNow = await pub.readContract({ address: resolver, abi, functionName: "text", args: [node, key] }).catch(() => "");
  if (textNow !== url) await tx(`setText ${key} ${a.ensName}`, "setText", [node, key, url]);
  else console.log(`${a.ensName}: ${key} already set`);
}
console.log(send ? "done" : "dry run finished; re-run with --send to broadcast");
