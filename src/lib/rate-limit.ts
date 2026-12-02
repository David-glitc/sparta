/**
 * Lightweight sliding-window per-IP rate limiter for API routes.
 * Prevents spam & bot abuse on orders, posts, comments, and newsletter signups.
 */

const buckets = new Map<string, number[]>();

export function checkRateLimit(
  req: Request,
  scope: string,
  maxRequests = 30,
  windowMs = 60_000
): { ok: boolean; remaining: number } {
  const ip =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local";
  const key = `${scope}:${ip}`;
  const now = Date.now();
  const prev = buckets.get(key) ?? [];
  const recent = prev.filter((ts) => now - ts < windowMs);

  if (recent.length >= maxRequests) {
    buckets.set(key, recent);
    return { ok: false, remaining: 0 };
  }

  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 2000) {
    const firstKey = buckets.keys().next().value;
    if (firstKey) buckets.delete(firstKey);
  }
  return { ok: true, remaining: maxRequests - recent.length };
}
