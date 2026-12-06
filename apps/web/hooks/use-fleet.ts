"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentSnapshotDTO, EventDTO, FleetDTO } from "@/lib/server/store";



/**
 * Fleet data client — polls /api/fleet and keeps the last good snapshot on
 * screen while refetching (stale-while-revalidate feel). No fleet data is
 * bundled: everything arrives from the backend engine.
 */

export type { EventDTO, AgentSnapshotDTO };
export type { FleetDTO };
export interface WebFleetDTO extends Omit<FleetDTO, "source"> {
  source: "desk-server" | "engine-fallback" | "mirror" | "not-configured";
}

export interface FleetState {
  data: WebFleetDTO | null;
  error: string | null;
  loading: boolean;
  refreshing: boolean;
  refresh: () => void;
}

async function fetchFleet(signal: AbortSignal): Promise<WebFleetDTO> {
  const res = await fetch("/api/fleet", { signal, cache: "no-store" });
  if (!res.ok) {
    let detail = `Fleet API returned ${res.status}`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) detail = body.error;
    } catch {
      // body wasn't JSON — keep the status detail
    }
    throw new Error(detail);
  }
  return (await res.json()) as WebFleetDTO;
}

export function useFleet(intervalMs = 5000): FleetState {
  const [data, setData] = useState<WebFleetDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const startFetch = useCallback((initial: boolean) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    fetchFleet(controller.signal)
      .then((dto) => {
        setData(dto);
        setError(null);
      })
      .catch((err: unknown) => {
        const e = err as Error;
        if (e.name === "AbortError") return;
        setError(e.message || "Fleet API unreachable");
      })
      .finally(() => {
        if (initial) setLoading(false);
        setRefreshing(false);
      });
  }, []);

  const refresh = useCallback(() => {
    setRefreshing(true);
    startFetch(false);
  }, [startFetch]);

  useEffect(() => {
    startFetch(true);
    const id = setInterval(() => {
      setRefreshing(true);
      startFetch(false);
    }, intervalMs);
    return () => {
      clearInterval(id);
      abortRef.current?.abort();
    };
  }, [startFetch, intervalMs]);

  return { data, error, loading, refreshing, refresh };
}
