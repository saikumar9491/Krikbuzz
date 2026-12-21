import { WebSocket, WebSocketServer } from 'ws';
import { Ball } from '../models/Ball.js';
import { createPubSubAdapter } from './pubSub.js';

export function createWsHub({ server, env, redis = null }) {
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    perMessageDeflate: false // Faster fan-out at high concurrency
  });

  /** @type {Map<string, Set<{ ws: WebSocket, state: 'replaying'|'live', buffer: Array<object>, lastSentSeq: number, matchId: string }>>} */
  const rooms = new Map();

  const pubSub = createPubSubAdapter({
    redis,
    instanceId: env.instanceId,
    onMessage: (matchId, payload) => {
      dispatchLocal(matchId, payload);
    }
  });

  function getRoom(matchId) {
    let room = rooms.get(matchId);
    if (!room) {
      room = new Set();
      rooms.set(matchId, room);
    }
    return room;
  }

  function safeSend(ws, serialized) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(serialized);
      return true;
    }
    return false;
  }

  /**
   * Fans out a payload to every socket subscribed to `matchId` in this process.
   * Serializes JSON ONCE per broadcast so 50–1000+ sockets share the exact string.
   */
  function dispatchLocal(matchId, payload) {
    const room = rooms.get(matchId);
    if (!room || room.size === 0) return;

    const isBall = payload?.type === 'ball' && Number.isInteger(payload?.seq);
    const serialized = JSON.stringify(payload);

    for (const client of room) {
      if (client.state === 'replaying') {
        client.buffer.push(payload);
        continue;
      }

      if (isBall) {
        if (payload.seq <= client.lastSentSeq) continue;
        client.lastSentSeq = payload.seq;
      }

      safeSend(client.ws, serialized);
    }
  }

  function broadcast(matchId, payload) {
    dispatchLocal(matchId, payload);
    pubSub.publish(matchId, payload);
  }

  function broadcastBall({ matchId, ball, scorecard, predictionWindow }) {
    broadcast(matchId, {
      type: 'ball',
      seq: ball.seq,
      matchId,
      ball,
      scorecard: scorecard || ball.snapshot,
      predictionWindow
    });
  }

  async function replayAndPromote(client, sinceSeq) {
    let replayedCount = 0;

    try {
      const missedBalls = await Ball.find({
        matchId: client.matchId,
        seq: { $gt: sinceSeq }
      })
        .sort({ seq: 1 })
        .limit(2000)
        .lean();

      for (const ball of missedBalls) {
        if (client.ws.readyState !== WebSocket.OPEN) return;
        if (ball.seq <= client.lastSentSeq) continue;

        const payload = {
          type: 'ball',
          seq: ball.seq,
          matchId: client.matchId,
          ball,
          scorecard: ball.snapshot,
          replayed: true
        };
        safeSend(client.ws, JSON.stringify(payload));
        client.lastSentSeq = ball.seq;
        replayedCount += 1;
      }

      // Drain any live events buffered DURING the MongoDB replay read
      while (client.buffer.length > 0) {
        if (client.ws.readyState !== WebSocket.OPEN) return;
        const queued = client.buffer.shift();
        if (queued?.type === 'ball' && Number.isInteger(queued?.seq)) {
          if (queued.seq <= client.lastSentSeq) continue;
          client.lastSentSeq = queued.seq;
        }
        safeSend(client.ws, JSON.stringify(queued));
      }

      client.state = 'live';

      safeSend(
        client.ws,
        JSON.stringify({
          type: 'sync',
          matchId: client.matchId,
          replayed: replayedCount,
          lastSeq: client.lastSentSeq
        })
      );
    } catch (err) {
      console.error('[ws] replay error:', err?.message || err);
      client.state = 'live';
      client.buffer.length = 0;
    }
  }

  wss.on('connection', (ws, req) => {
    let url;
    try {
      url = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    } catch {
      ws.close(1008, 'Invalid connection URL');
      return;
    }

    const matchId = (url.searchParams.get('matchId') || env.demoMatchId || 'demo').trim();
    const rawSince = url.searchParams.get('since');
    const parsedSince = rawSince === null ? 0 : Number.parseInt(rawSince, 10);
    const sinceSeq = Number.isFinite(parsedSince) && parsedSince > 0 ? parsedSince : 0;

    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    const client = {
      ws,
      matchId,
      state: 'replaying',
      buffer: [],
      lastSentSeq: sinceSeq
    };

    const room = getRoom(matchId);
    room.add(client);
    pubSub.ensureSubscribed(matchId);

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg?.type === 'ping') {
          safeSend(ws, JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    ws.on('close', () => {
      const r = rooms.get(matchId);
      if (r) {
        r.delete(client);
        if (r.size === 0) rooms.delete(matchId);
      }
    });

    ws.on('error', () => {
      const r = rooms.get(matchId);
      if (r) r.delete(client);
    });

    // Perform ordered replay without missing live broadcasts arriving meanwhile
    replayAndPromote(client, sinceSeq);
  });

  // Heartbeat to prune zombie mobile connections
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      try {
        ws.ping();
      } catch {
        ws.terminate();
      }
    }
  }, 25000);
  if (heartbeat.unref) heartbeat.unref();

  function getStats() {
    const byMatch = {};
    for (const [matchId, room] of rooms.entries()) {
      byMatch[matchId] = room.size;
    }
    return { totalConnections: wss.clients.size, byMatch };
  }

  function close() {
    clearInterval(heartbeat);
    for (const ws of wss.clients) {
      ws.terminate();
    }
    return new Promise((resolve) => wss.close(() => resolve()));
  }

  return { broadcast, broadcastBall, getStats, close };
}
