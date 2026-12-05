import "server-only";

/**
 * In-memory fixed-window rate limiter (spec NFR: 60 req/min/IP on public
 * endpoints). Per deployment instance; for multi-instance deployments front
 * it with the proxy/edge limiter.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function rateLimit(
  req: Request,
  limit = 60,
  windowMs = 60_000,
): RateLimitResult {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = (forwarded ? forwarded.split(",")[0]!.trim() : null) ?? "local";
  const path = new URL(req.url).pathname;
  const key = `${ip}:${path}`;
  const now = Date.now();

  const bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSec: 0 };
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  return { ok: true, remaining: limit - bucket.count, retryAfterSec: 0 };
}

export function tooManyRequests(res: RateLimitResult): Response {
  return new Response(
    JSON.stringify({
      error: "rate_limited",
      detail: `Too many requests for this endpoint — retry in ${res.retryAfterSec}s.`,
    }),
    {
      status: 429,
      headers: {
        "content-type": "application/json",
        "retry-after": String(res.retryAfterSec),
      },
    },
  );
}
