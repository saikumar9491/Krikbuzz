import Redis from 'ioredis';

/**
 * Creates optional Redis publisher/subscriber/command clients for G1 multi-instance WS scaling
 * and distributed rate limiting. Returns null clients when REDIS_URL is not configured.
 */
export function createRedisClients(redisUrl) {
  if (!redisUrl) {
    return { enabled: false, pub: null, sub: null, client: null, close: async () => {} };
  }

  const options = {
    lazyConnect: false,
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    retryStrategy: (times) => Math.min(times * 200, 3000)
  };

  const pub = new Redis(redisUrl, options);
  const sub = new Redis(redisUrl, options);
  const client = new Redis(redisUrl, options);

  const logError = (name) => (err) => {
    console.warn(`[redis:${name}] error:`, err?.message || err);
  };
  pub.on('error', logError('pub'));
  sub.on('error', logError('sub'));
  client.on('error', logError('client'));

  return {
    enabled: true,
    pub,
    sub,
    client,
    close: async () => {
      await Promise.allSettled([pub.quit(), sub.quit(), client.quit()]);
    }
  };
}
