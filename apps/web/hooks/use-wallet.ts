"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * EVM wallet connection over raw EIP-1193 (MetaMask, Rabby, Brave, …). No
 * external SDK: request accounts, track chain/accounts, switch to Sepolia.
 * Sepolia is where AgentGuardHook v2 and the fleet's EVM-side functions live.
 */

export const SEPOLIA_CHAIN_ID = 11155111;
export const SEPOLIA_CHAIN_ID_HEX = "0xaa36a7";

interface Eip1193Provider {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
  on?(event: string, handler: (...args: unknown[]) => void): void;
  removeListener?(event: string, handler: (...args: unknown[]) => void): void;
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

export interface WalletState {
  /** null = still detecting an injected provider. */
  available: boolean | null;
  address: string | null;
  chainId: number | null;
  connecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
  switchToSepolia: () => Promise<void>;
}

function shortError(err: unknown): string {
  const e = err as { code?: number; message?: string };
  if (e.code === 4001) return "Connection request rejected in the wallet.";
  if (e.code === -32002) return "A connection request is already pending in the wallet.";
  return e.message ?? "Wallet request failed.";
}

export function useWallet(): WalletState {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const eth = typeof window !== "undefined" ? window.ethereum : undefined;
    if (!eth) {
      // No injected provider — resolve detection asynchronously so the effect
      // body stays free of synchronous setState.
      const id = setTimeout(() => setAvailable(false), 0);
      return () => clearTimeout(id);
    }

    // Silent reconnect for previously authorized accounts.
    eth
      .request({ method: "eth_accounts" })
      .then((accounts) => {
        const list = accounts as string[];
        setAvailable(true);
        if (list.length > 0) setAddress(list[0]!);
      })
      .catch(() => setAvailable(true));
    eth
      .request({ method: "eth_chainId" })
      .then((id) => setChainId(parseInt(String(id), 16)))
      .catch(() => undefined);

    const onAccounts = (...args: unknown[]) => {
      const accounts = args[0] as string[];
      setAddress(accounts.length > 0 ? accounts[0]! : null);
    };
    const onChain = (...args: unknown[]) => setChainId(parseInt(String(args[0]), 16));
    eth.on?.("accountsChanged", onAccounts);
    eth.on?.("chainChanged", onChain);
    return () => {
      eth.removeListener?.("accountsChanged", onAccounts);
      eth.removeListener?.("chainChanged", onChain);
    };
  }, []);

  const connect = useCallback(async () => {
    const eth = typeof window !== "undefined" ? window.ethereum : undefined;
    if (!eth) {
      setError("No injected wallet found — install MetaMask or another EVM wallet.");
      return;
    }
    setConnecting(true);
    setError(null);
    try {
      const accounts = (await eth.request({ method: "eth_requestAccounts" })) as string[];
      setAddress(accounts[0] ?? null);
      const id = (await eth.request({ method: "eth_chainId" })) as string;
      setChainId(parseInt(id, 16));
    } catch (err) {
      setError(shortError(err));
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setAddress(null);
    setError(null);
  }, []);

  const switchToSepolia = useCallback(async () => {
    const eth = typeof window !== "undefined" ? window.ethereum : undefined;
    if (!eth) return;
    setError(null);
    try {
      await eth.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: SEPOLIA_CHAIN_ID_HEX }],
      });
      setChainId(SEPOLIA_CHAIN_ID);
    } catch (err) {
      const e = err as { code?: number; message?: string };
      // 4902 = chain not added → add it, then retry the switch.
      if (e.code === 4902) {
        try {
          await eth.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: SEPOLIA_CHAIN_ID_HEX,
                chainName: "Sepolia",
                nativeCurrency: { name: "Sepolia ETH", symbol: "ETH", decimals: 18 },
                rpcUrls: ["https://ethereum-sepolia-rpc.publicnode.com"],
                blockExplorerUrls: ["https://sepolia.etherscan.io"],
              },
            ],
          });
          setChainId(SEPOLIA_CHAIN_ID);
        } catch (addErr) {
          setError(shortError(addErr));
        }
      } else {
        setError(shortError(err));
      }
    }
  }, []);

  return { available, address, chainId, connecting, error, connect, disconnect, switchToSepolia };
}
