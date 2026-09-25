/** Past this many tracked keys, the ones with no hit left in the window are dropped. */
const PRUNE_ABOVE = 10_000;

/**
 * Counts hits per key over a sliding window, in this process's memory. That
 * is enough for one instance; behind several, each counts its own share, and a
 * restart forgets everything — acceptable for spam protection, not for
 * anything that must hold.
 */
export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly window_ms: number,
  ) {}

  /** Records a hit and answers whether it fits in the window. */
  take(key: string, now = Date.now()): boolean {
    const since = now - this.window_ms;
    const recent = (this.hits.get(key) ?? []).filter((at) => at > since);
    const allowed = recent.length < this.limit;

    if (allowed) recent.push(now);
    this.hits.set(key, recent);

    if (this.hits.size > PRUNE_ABOVE) this.prune(since);

    return allowed;
  }

  private prune(since: number): void {
    for (const [key, times] of this.hits) {
      if (times.every((at) => at <= since)) this.hits.delete(key);
    }
  }
}
