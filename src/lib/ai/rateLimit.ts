import { ApiError } from "@/lib/api/respond";

/** Sliding window per key, in memory (per server instance, like the rest of the mock state). */
export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string, now = Date.now()) => {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= limit) {
      const retryAfterSec = Math.ceil((recent[0] + windowMs - now) / 1000);
      throw new ApiError("RATE_LIMITED", `Too many requests. Try again in ${retryAfterSec} seconds.`, 429, { retryAfterSec });
    }
    hits.set(key, [...recent, now]);
  };
}
