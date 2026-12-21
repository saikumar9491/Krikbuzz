import crypto from 'crypto';
import mongoose from 'mongoose';

const RELEASE_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

const DEFAULT_LOCK_TTL_MS = 5000;
const DEFAULT_ACQUIRE_TIMEOUT_MS = 8000;
const LOCK_RETRY_MS = 15;

/**
 * Coordinates mutually exclusive operations (`stepBall`, `submitPrediction`,
 * `settleCompletedOver`) on a match so prediction acceptance, over-start locking,
 * and settlement are strictly serialized and free of phantom-row races.
 *
 * - Single-instance: in-process FIFO promise mutex per matchId.
 * - Multi-instance (when REDIS_URL is configured): Redis distributed mutex
 *   (`SET NX PX` with atomic Lua release-if-owner).
 * - Replica set / MongoDB Atlas: exposes `supportsTransactions()` so competing
 *   operations ALSO coordinate via a MongoDB multi-document transaction on the
 *   shared `Match` document (`predictionRevision`).
 */
export function createMatchCoordinator({
  redisClient = null,
  lockTtlMs = DEFAULT_LOCK_TTL_MS,
  acquireTimeoutMs = DEFAULT_ACQUIRE_TIMEOUT_MS
} = {}) {
  const localChains = new Map();
  let cachedTxnSupport = null;

  async function withLocalLock(matchId, fn) {
    const prev = localChains.get(matchId) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
      release = resolve;
    });
    localChains.set(matchId, prev.then(() => current));
    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (localChains.get(matchId) === current) {
        localChains.delete(matchId);
      }
    }
  }

  async function acquireRedisLock(key, token) {
    const deadline = Date.now() + acquireTimeoutMs;
    while (Date.now() < deadline) {
      const ok = await redisClient.set(key, token, 'PX', lockTtlMs, 'NX');
      if (ok === 'OK') return true;
      await new Promise((r) => setTimeout(r, LOCK_RETRY_MS));
    }
    throw new Error(`Timed out acquiring distributed lock for ${key}`);
  }

  async function releaseRedisLock(key, token) {
    try {
      await redisClient.eval(RELEASE_LUA, 1, key, token);
    } catch {
      // TTL guarantees lock release even if Redis drops during unlock
    }
  }

  async function withMatchLock(matchId, fn) {
    return withLocalLock(matchId, async () => {
      if (!redisClient) {
        return fn();
      }
      const lockKey = `krikbuzz:lock:match:${matchId}`;
      const token = crypto.randomBytes(12).toString('hex');
      await acquireRedisLock(lockKey, token);
      try {
        return await fn();
      } finally {
        await releaseRedisLock(lockKey, token);
      }
    });
  }

  async function supportsTransactions() {
    if (cachedTxnSupport !== null) return cachedTxnSupport;
    try {
      if (mongoose.connection.readyState !== 1) return false;
      const admin = mongoose.connection.db.admin();
      const info = await admin.command({ hello: 1 });
      cachedTxnSupport = Boolean(info?.setName || info?.msg === 'isdbgrid');
    } catch {
      cachedTxnSupport = false;
    }
    return cachedTxnSupport;
  }

  function resetTopologyCache() {
    cachedTxnSupport = null;
  }

  return { withMatchLock, supportsTransactions, resetTopologyCache };
}
