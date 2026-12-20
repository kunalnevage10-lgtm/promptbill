// In-memory fixed-window per-IP rate limiter (single Node process only).
// For multi-instance or serverless production deployments, replace this backing Map
// with a shared store such as Redis / Upstash (@upstash/ratelimit).

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 10_000;

const globalForRateLimit = globalThis as typeof globalThis & {
  __promptbillRateLimits?: Map<string, RateLimitBucket>;
};

function getStore(): Map<string, RateLimitBucket> {
  if (!globalForRateLimit.__promptbillRateLimits) {
    globalForRateLimit.__promptbillRateLimits = new Map();
  }
  return globalForRateLimit.__promptbillRateLimits;
}

function pruneExpiredBuckets(store: Map<string, RateLimitBucket>, now: number) {
  if (store.size < MAX_BUCKETS) return;
  for (const [bucketKey, bucket] of store) {
    if (bucket.resetAt <= now) {
      store.delete(bucketKey);
    }
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}

export function checkIpRateLimit(
  ip: string,
  key: string,
  limit: number,
  windowMs: number,
  now: number = Date.now()
): RateLimitResult {
  const store = getStore();
  pruneExpiredBuckets(store, now);

  const safeLimit = Math.max(1, Math.floor(limit));
  const safeWindowMs = Math.max(1, windowMs);
  const bucketKey = `${key}:${ip || "unknown"}`;
  const existing = store.get(bucketKey);

  if (!existing || existing.resetAt <= now) {
    store.set(bucketKey, { count: 1, resetAt: now + safeWindowMs });
    return {
      allowed: true,
      remaining: safeLimit - 1,
      retryAfterSec: 0,
    };
  }

  if (existing.count >= safeLimit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, safeLimit - existing.count),
    retryAfterSec: 0,
  };
}
