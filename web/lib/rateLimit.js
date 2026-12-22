import 'server-only';

// Fixed-window rate limiter kept in memory. Good enough for one server instance; on serverless platforms each
// instance has its own counters, so a shared store (Redis/Upstash) is needed for a hard global limit.
const buckets = new Map();

export function clientIp(request) {
  return (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || request.headers.get('x-real-ip') || 'local';
}

export function rateLimit(key, { limit, windowMs, now = Date.now() }) {
  let b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + windowMs };
    buckets.set(key, b);
  }
  b.count += 1;
  if (buckets.size > 10_000) for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
  return { ok: b.count <= limit, remaining: Math.max(0, limit - b.count), retryAfter: Math.ceil((b.resetAt - now) / 1000) };
}
