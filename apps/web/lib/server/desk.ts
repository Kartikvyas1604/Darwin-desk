import "server-only";

/**
 * Bridge to the live desk-server (apps/desk-server — the EC2 deployment that
 * holds the operator keys, talks to Hedera, the facilitator, and the Uniswap
 * v4 hook). When DESK_SERVER_URL is configured, every fleet surface in the
 * web app proxies to it — one backend, one truth. When it is unset, the web
 * app falls back to its local deterministic engine and labels itself clearly.
 */
export const DESK_SERVER_URL = process.env.DESK_SERVER_URL?.replace(/\/$/, "") ?? "";

export function deskConfigured(): boolean {
  return DESK_SERVER_URL !== "";
}

export interface DeskResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}

export async function deskFetch<T>(
  path: string,
  init?: {
    method?: string; body?: unknown; adminKey?: string | null; timeoutMs?: number;
    /** Extra request headers (e.g. forwarded payment headers). */
    headers?: Record<string, string>;
    /** Return the raw Response so callers can forward status + headers. */
    raw?: boolean;
  },
): Promise<DeskResult<T>> {
  if (!deskConfigured()) return { ok: false, status: 0, data: null, error: "desk-server not configured" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init?.timeoutMs ?? 12_000);
  try {
    const headers: Record<string, string> = { accept: "application/json" };
    if (init?.body !== undefined) headers["content-type"] = "application/json";
    if (init?.adminKey) headers["x-admin-key"] = init.adminKey;
    Object.assign(headers, init?.headers ?? {});
    const res = await fetch(`${DESK_SERVER_URL}${path}`, {
      method: init?.method ?? "GET",
      headers,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
      cache: "no-store",
    });
    if (init?.raw) {
      // Header-sensitive flows (x402) need the untouched Response.
      return { ok: res.ok, status: res.status, data: res as unknown as T, error: res.ok ? null : `desk-server ${res.status}` };
    }
    const data = (await res.json().catch(() => null)) as T | null;
    return { ok: res.ok, status: res.status, data, error: res.ok ? null : `desk-server ${res.status}` };
  } catch (err) {
    return { ok: false, status: 0, data: null, error: (err as Error).message || "desk-server unreachable" };
  } finally {
    clearTimeout(timer);
  }
}
