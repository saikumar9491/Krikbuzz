const CHANNEL_PREFIX = 'krikbuzz:match:';

/**
 * Abstracts fan-out across single or multiple backend instances (G1).
 * Uses Redis Pub/Sub when enabled, otherwise dispatches purely in-process.
 */
export function createPubSubAdapter({ redis, instanceId, onMessage }) {
  const subscribedChannels = new Set();

  if (redis?.enabled && redis.sub) {
    redis.sub.on('message', (channel, raw) => {
      if (!channel.startsWith(CHANNEL_PREFIX)) return;
      const matchId = channel.slice(CHANNEL_PREFIX.length);
      try {
        const envelope = JSON.parse(raw);
        // Ignore own publications — already delivered locally
        if (envelope.origin === instanceId) return;
        onMessage(matchId, envelope.payload);
      } catch (err) {
        console.warn('[pubsub] invalid message:', err?.message || err);
      }
    });
  }

  async function ensureSubscribed(matchId) {
    if (!redis?.enabled || !redis.sub) return;
    const channel = `${CHANNEL_PREFIX}${matchId}`;
    if (subscribedChannels.has(channel)) return;
    subscribedChannels.add(channel);
    try {
      await redis.sub.subscribe(channel);
    } catch (err) {
      subscribedChannels.delete(channel);
      console.warn('[pubsub] subscribe failed:', err?.message || err);
    }
  }

  function publish(matchId, payload) {
    if (!redis?.enabled || !redis.pub) return;
    const channel = `${CHANNEL_PREFIX}${matchId}`;
    const message = JSON.stringify({ origin: instanceId, payload });
    redis.pub.publish(channel, message).catch((err) => {
      console.warn('[pubsub] publish failed:', err?.message || err);
    });
  }

  return { ensureSubscribed, publish };
}
