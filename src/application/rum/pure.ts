export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const clamped = Math.min(Math.max(p, 0), 1);
  const idx = (sorted.length - 1) * clamped;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export interface RateLimiter {
  allow(): boolean;
}

export function makeRateLimiter(max: number, windowMs: number): RateLimiter {
  let windowStart = 0;
  let count = 0;
  return {
    allow(): boolean {
      const now = Date.now();
      if (now - windowStart >= windowMs) {
        windowStart = now;
        count = 0;
      }
      if (count >= max) return false;
      count += 1;
      return true;
    }
  };
}
