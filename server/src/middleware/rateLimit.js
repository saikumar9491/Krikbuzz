/**
 * Sliding-window rate limiter supporting optional Redis (G1 distributed scaling)
 * with an in-memory fallback for single-instance operation and tests.
 */
export function createSlidingWindowLimiter({ max, windowMs, redisClient = null, prefix = 'rl' }) {
  const buckets = new Map();

  // Periodic cleanup for bounded memory in single-instance mode
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of buckets.entries()) {
      const kept = timestamps.filter((ts) => ts > cutoff);
      if (kept.length === 0) buckets.delete(key);
      else buckets.set(key, kept);
    }
  }, Math.max(windowMs * 2, 30000));
  if (cleanupTimer.unref) cleanupTimer.unref();

  async function consume(key) {
    const now = Date.now();
    const cutoff = now - windowMs;

    if (redisClient) {
      try {
        const redisKey = `${prefix}:${key}`;
        const member = `${now}-${Math.random().toString(36).slice(2, 8)}`;
        const pipeline = redisClient.pipeline();
        pipeline.zremrangebyscore(redisKey, 0, cutoff);
        pipeline.zcard(redisKey);
        const results = await pipeline.exec();
        const currentCount = results?.[1]?.[1] ?? 0;

        if (currentCount >= max) {
          const oldest = await redisClient.zrange(redisKey, 0, 0, 'WITHSCORES');
          const oldestTs = oldest?.[1] ? Number(oldest[1]) : now;
          const retryAfterMs = Math.max(250, oldestTs + windowMs - now);
          return { allowed: false, remaining: 0, retryAfterSec: Math.ceil(retryAfterMs / 1000) };
        }

        const addPipe = redisClient.pipeline();
        addPipe.zadd(redisKey, now, member);
        addPipe.pexpire(redisKey, windowMs + 1000);
        await addPipe.exec();
        return { allowed: true, remaining: Math.max(0, max - currentCount - 1), retryAfterSec: 0 };
      } catch {
        // Fall through to in-memory limiter if Redis temporarily blips
      }
    }

    const existing = buckets.get(key) || [];
    const active = existing.filter((ts) => ts > cutoff);
    if (active.length >= max) {
      const oldestTs = active[0];
      const retryAfterMs = Math.max(250, oldestTs + windowMs - now);
      buckets.set(key, active);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.ceil(retryAfterMs / 1000)
      };
    }

    active.push(now);
    buckets.set(key, active);
    return {
      allowed: true,
      remaining: Math.max(0, max - active.length),
      retryAfterSec: 0
    };
  }

  function reset() {
    buckets.clear();
  }

  return { consume, reset };
}
