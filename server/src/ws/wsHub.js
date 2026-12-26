import { WebSocket, WebSocketServer } from 'ws';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { createPubSubAdapter } from './pubSub.js';

const MATCH_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
const NON_NEG_INT_PATTERN = /^\d+$/;
const MAX_REPLAY_BUFFER_SIZE = 500;
const MAX_BUFFERED_BYTES = 1024 * 1024; // 1 MB backpressure limit per socket
const MAX_REPLAY_BATCH = 2000;

export function validateWsParams(searchParams, defaultMatchId = 'demo') {
  const rawMatchId = searchParams.get('matchId');
  const matchId = rawMatchId === null ? defaultMatchId : rawMatchId.trim();
  if (!MATCH_ID_PATTERN.test(matchId)) {
    return { valid: false, reason: 'Invalid matchId parameter' };
  }

  const rawSince = searchParams.get('since');
  if (rawSince === null || rawSince === '') {
    return { valid: true, matchId, sinceSeq: 0 };
  }
  if (!NON_NEG_INT_PATTERN.test(rawSince.trim())) {
    return { valid: false, reason: 'Invalid since parameter (must be a non-negative integer)' };
  }

  const parsed = Number.parseInt(rawSince.trim(), 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return { valid: false, reason: 'since parameter out of range' };
  }

  return { valid: true, matchId, sinceSeq: parsed };
}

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

  function removeClient(client) {
    const room = rooms.get(client.matchId);
    if (room) {
      room.delete(client);
      if (room.size === 0) rooms.delete(client.matchId);
    }
  }

  function safeSend(client, serialized) {
    const { ws } = client;
    if (ws.readyState !== WebSocket.OPEN) return false;

    // Backpressure guard: disconnect slow consumers cleanly so they recover via replay
    if (ws.bufferedAmount > MAX_BUFFERED_BYTES) {
      removeClient(client);
      try {
        ws.close(1008, 'Slow consumer — reconnect with since parameter');
      } catch {
        ws.terminate();
      }
      return false;
    }

    try {
      ws.send(serialized);
      return true;
    } catch {
      removeClient(client);
      try {
        ws.terminate();
      } catch {
        // noop
      }
      return false;
    }
  }

  function bufferLiveEvent(client, payload) {
    if (client.buffer.length >= MAX_REPLAY_BUFFER_SIZE) {
      // Bounded buffer exceeded during long replay — ask client to reconnect cleanly
      removeClient(client);
      try {
        client.ws.close(1013, 'Replay buffer overflow — please reconnect');
      } catch {
        client.ws.terminate();
      }
      return;
    }
    client.buffer.push(payload);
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

    for (const client of Array.from(room)) {
      if (client.state === 'replaying') {
        bufferLiveEvent(client, payload);
        continue;
      }

      if (isBall) {
        if (payload.seq <= client.lastSentSeq) continue;
        client.lastSentSeq = payload.seq;
      }

      safeSend(client, serialized);
    }
  }

  function broadcast(matchId, payload) {
    dispatchLocal(matchId, payload);
    pubSub.publish(matchId, payload);
  }

  function broadcastBall({ matchId, ball, scorecard, predictionWindow, activeInnings }) {
    broadcast(matchId, {
      type: 'ball',
      seq: ball.seq,
      matchId,
      broadcastAt: Date.now(),
      ball,
      scorecard: scorecard || ball.snapshot,
      predictionWindow,
      ...(activeInnings ? { activeInnings } : {})
    });
  }

  /**
   * Race-free 8-step ordered reconnect replay:
   * 1. Registered in 'replaying' mode before calling this function
   * 2. Live events arriving during DB read go into client.buffer
   * 3. Establish committed high-water sequence from Match
   * 4. Query persisted balls with sinceSeq < seq <= highWaterSeq
   * 5. Send historical balls in strictly ascending seq order
   * 6. Sort and deduplicate buffered live events
   * 7. Flush all remaining buffered events in order
   * 8. Switch synchronously to 'live' mode (zero race window in single-threaded JS turn)
   */
  async function replayAndPromote(client, sinceSeq) {
    let replayedCount = 0;

    try {
      // Step 3: committed high-water mark
      const matchDoc = await Match.findOne({ matchId: client.matchId }).select('lastSeq').lean();
      const highWaterSeq = matchDoc?.lastSeq ?? 0;

      // Step 4: query strictly (sinceSeq, highWaterSeq] ascending
      if (highWaterSeq > sinceSeq) {
        const missedBalls = await Ball.find({
          matchId: client.matchId,
          seq: { $gt: sinceSeq, $lte: highWaterSeq }
        })
          .sort({ seq: 1 })
          .limit(MAX_REPLAY_BATCH)
          .lean();

        // Step 5: send historical balls in ascending seq order
        for (const ball of missedBalls) {
          if (client.ws.readyState !== WebSocket.OPEN) return;
          if (ball.seq <= client.lastSentSeq) continue;

          const payload = {
            type: 'ball',
            seq: ball.seq,
            matchId: client.matchId,
            broadcastAt: Date.now(),
            ball,
            scorecard: ball.snapshot,
            replayed: true
          };
          if (!safeSend(client, JSON.stringify(payload))) return;
          client.lastSentSeq = ball.seq;
          replayedCount += 1;
        }
      }

      // Steps 6 & 7: sort & deduplicate buffered ball events, preserve non-ball order, flush synchronously
      const rawBuffer = client.buffer.splice(0, client.buffer.length);
      const bufferedBalls = [];
      const bufferedOthers = [];

      for (const evt of rawBuffer) {
        if (evt?.type === 'ball' && Number.isInteger(evt?.seq)) {
          bufferedBalls.push(evt);
        } else {
          bufferedOthers.push(evt);
        }
      }

      bufferedBalls.sort((a, b) => a.seq - b.seq);
      for (const evt of bufferedBalls) {
        if (client.ws.readyState !== WebSocket.OPEN) return;
        if (evt.seq <= client.lastSentSeq) continue;
        if (!safeSend(client, JSON.stringify(evt))) return;
        client.lastSentSeq = evt.seq;
        replayedCount += 1;
      }

      for (const evt of bufferedOthers) {
        if (client.ws.readyState !== WebSocket.OPEN) return;
        if (!safeSend(client, JSON.stringify(evt))) return;
      }

      // Step 8: atomic switch to live mode (no await between buffer drain and state flip!)
      client.state = 'live';

      safeSend(
        client,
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

    const validation = validateWsParams(url.searchParams, env.demoMatchId || 'demo');
    if (!validation.valid) {
      ws.close(1008, validation.reason);
      return;
    }

    const { matchId, sinceSeq } = validation;

    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    // Step 1: register connection in 'replaying' mode BEFORE async DB calls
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
          safeSend(client, JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    ws.on('close', () => removeClient(client));
    ws.on('error', () => removeClient(client));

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
