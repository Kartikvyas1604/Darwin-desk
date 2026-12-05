"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentSnapshotDTO, EventDTO, FleetDTO } from "@/lib/server/store";

/**
 * Fleet data client — polls /api/fleet and keeps the last good snapshot on
 * screen while refetching (stale-while-revalidate feel). No fleet data is
 * bundled: everything arrives from the backend engine.
 */

export type { EventDTO, FleetDTO, AgentSnapshotDTO };

export interface FleetState {
  data: FleetDTO | null;
  error: string | null;
  loading: boolean;
  refreshing: boolean;
  refresh: () => void;
}

async function fetchFleet(signal: AbortSignal): Promise<FleetDTO> {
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
  return (await res.json()) as FleetDTO;
}

export function useFleet(intervalMs = 5000): FleetState {
  const [data, setData] = useState<FleetDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async (initial: boolean) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const dto = await fetchFleet(controller.signal);
      setData(dto);
      setError(null);
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setError((err as Error).message || "Fleet API unreachable");
    } finally {
      if (initial) setLoading(false);
      else setRefreshing(false);
    }
  }, []);

  const refresh = useCallback(() => {
    setRefreshing(true);
    void load(false);
  }, [load]);

  useEffect(() => {
    void load(true);
    const id = setInterval(() => {
      setRefreshing(true);
      void load(false);
    }, intervalMs);
    return () => {
      clearInterval(id);
      abortRef.current?.abort();
    };
  }, [load, intervalMs]);

  return { data, error, loading, refreshing, refresh };
}
