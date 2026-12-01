import { makeRateLimiter } from '@app/rum/pure';
import type { RateLimiter } from '@app/rum/pure';

export const API_RATE_LIMIT_PER_MIN_DEFAULT = 240;
export const API_RATE_LIMIT_PER_MIN_MAX = 10_000;
export const API_RATE_LIMIT_WINDOW_MS = 60_000;

function parsePerMinWithDefault(raw: unknown, fallback: number): number {
  if (raw === null || raw === undefined || (typeof raw === 'string' && raw.trim() === '')) {
    return fallback;
  }
  const n = typeof raw === 'string' ? Number(raw.trim()) : Number(raw);
  if (!Number.isFinite(n) || n < 0) return fallback;
  if (n === 0) return 0;
  return Math.min(Math.trunc(n), API_RATE_LIMIT_PER_MIN_MAX);
}

export function parseApiRateLimitPerMin(raw: unknown): number {
  return parsePerMinWithDefault(raw, API_RATE_LIMIT_PER_MIN_DEFAULT);
}

export const API_TOKEN_GET_RATE_LIMIT_PER_MIN_DEFAULT = 120;

export function parseTokenGetRateLimitPerMin(raw: unknown): number {
  return parsePerMinWithDefault(raw, API_TOKEN_GET_RATE_LIMIT_PER_MIN_DEFAULT);
}

export interface KeyedRateLimiter {
  allow(key: string, max: number): boolean;
}

export function makeKeyedRateLimiter(windowMs: number, maxKeys = 4096): KeyedRateLimiter {
  const buckets = new Map<string, { limiter: RateLimiter; lastSeen: number }>();
  return {
    allow(key: string, max: number): boolean {
      const now = Date.now();
      if (!buckets.has(key) && buckets.size >= maxKeys) {
        for (const [k, b] of buckets) {
          if (now - b.lastSeen >= windowMs) buckets.delete(k);
        }
        if (buckets.size >= maxKeys) {
          let oldestKey: string | null = null;
          let oldestAt = Number.POSITIVE_INFINITY;
          for (const [k, b] of buckets) {
            if (b.lastSeen < oldestAt) {
              oldestAt = b.lastSeen;
              oldestKey = k;
            }
          }
          if (oldestKey !== null) buckets.delete(oldestKey);
        }
      }
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { limiter: makeRateLimiter(max, windowMs), lastSeen: now };
        buckets.set(key, bucket);
      }
      bucket.lastSeen = now;
      return bucket.limiter.allow();
    }
  };
}
