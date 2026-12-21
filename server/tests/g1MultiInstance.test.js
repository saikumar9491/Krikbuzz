import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { EventEmitter } from 'events';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { WebSocket } from 'ws';
import { connectDB, disconnectDB, ensureIndexes } from '../src/config/db.js';
import * as models from '../src/models/index.js';
import { createServerInstance } from '../src/server.js';
import { ensureDemoMatch } from '../src/simulator/matchSimulator.js';
import { createMatchCoordinator } from '../src/utils/matchCoordinator.js';
import { createSlidingWindowLimiter } from '../src/middleware/rateLimit.js';
import { createChatService } from '../src/services/chatService.js';
import { createModerationService } from '../src/ai/moderationService.js';
import { createApp } from '../src/app.js';
import { createWsHub } from '../src/ws/wsHub.js';
import { createMatchSimulator } from '../src/simulator/matchSimulator.js';
import { createAskService } from '../src/ai/askService.js';
import http from 'http';

/**
 * Shared in-memory Redis Pub/Sub + Sorted Set + Atomic Lock broker.
 * NOTE: Clearly simulates Redis protocol behavior across 2 independent Node HTTP/WS
 * server instances in a single test process because no external Redis server is installed locally.
 */
function createSharedFakeRedisBroker() {
  const emitter = new EventEmitter();
  const zsets = new Map();
  const locks = new Map();
  let dropPubSub = false;

  function makeClient() {
    const subEmitter = new EventEmitter();
    return {
      pub: {
        async publish(channel, message) {
          if (dropPubSub) throw new Error('Simulated Redis outage');
          emitter.emit('message', channel, message);
          return 1;
        },
        async quit() {}
      },
      sub: {
        on(event, fn) {
          if (event === 'message') {
            emitter.on('message', fn);
          } else {
            subEmitter.on(event, fn);
          }
        },
        async subscribe() {
          if (dropPubSub) throw new Error('Simulated Redis outage');
        },
        async quit() {}
      },
      client: {
        async set(key, value, _mode, ttlMs, nx) {
          if (nx === 'NX') {
            const existing = locks.get(key);
            if (existing && existing.expiresAt > Date.now()) return null;
          }
          locks.set(key, { value, expiresAt: Date.now() + ttlMs });
          return 'OK';
        },
        async eval(_script, _numKeys, key, expectedToken) {
          const existing = locks.get(key);
          if (existing && existing.value === expectedToken) {
            locks.delete(key);
            return 1;
          }
          return 0;
        },
        pipeline() {
          const ops = [];
          const p = {
            zremrangebyscore(key, min, max) {
              ops.push(() => {
                const arr = (zsets.get(key) || []).filter((e) => e.score < min || e.score > max);
                zsets.set(key, arr);
                return [null, 0];
              });
              return p;
            },
            zcard(key) {
              ops.push(() => [null, (zsets.get(key) || []).length]);
              return p;
            },
            zadd(key, score, member) {
              ops.push(() => {
                const arr = zsets.get(key) || [];
                arr.push({ score, member });
                zsets.set(key, arr);
                return [null, 1];
              });
              return p;
            },
            pexpire() {
              ops.push(() => [null, 1]);
              return p;
            },
            async exec() {
              return ops.map((fn) => fn());
            }
          };
          return p;
        },
        async zrange(key) {
          const arr = [...(zsets.get(key) || [])].sort((a, b) => a.score - b.score);
          return arr.length ? [arr[0].member, String(arr[0].score)] : [];
        },
        async quit() {}
      },
      enabled: true,
      close: async () => {}
    };
  }

  return {
    makeClient,
    setOutage(val) {
      dropPubSub = val;
    },
    resetRateLimits() {
      zsets.clear();
    }
  };
}

async function bootReplica({ instanceId, redis, mongoUri }) {
  const env = {
    nodeEnv: 'test',
    isTest: true,
    mongoUri,
    jwtSecret: 'g1-multi-instance-test-secret-key-123456',
    jwtExpiresIn: '7d',
    bcryptRounds: 4,
    corsOrigin: ['*'],
    demoMatchId: 'demo',
    demoOversPerInnings: 20,
    simulatorIntervalMs: 2500,
    simulatorAutostart: false,
    instanceId,
    chatRateLimitMax: 5,
    chatRateLimitWindowMs: 10000
  };

  const coordinator = createMatchCoordinator({ redisClient: redis.client });
  const wsHubRef = { current: null };
  const chatRateLimiter = createSlidingWindowLimiter({
    max: 5,
    windowMs: 10000,
    redisClient: redis.client,
    prefix: 'g1:chat'
  });
  const moderationService = createModerationService({ aiProvider: { enabled: false }, enabled: false });
  const chatService = createChatService({
    rateLimiter: chatRateLimiter,
    moderationService,
    onMessageCreated: ({ matchId, message }) => {
      wsHubRef.current?.broadcast(matchId, { type: 'chat', matchId, message });
    }
  });
  const askService = createAskService({ aiProvider: { enabled: false } });
  const simulator = createMatchSimulator({
    env,
    coordinator,
    onBallPersisted: ({ matchId, ball, match, predictionWindow }) => {
      wsHubRef.current?.broadcastBall({
        matchId,
        ball,
        scorecard: match.scorecard,
        predictionWindow
      });
    }
  });

  const app = createApp({ env, simulator, coordinator, chatService, askService, wsHubRef });
  const server = http.createServer(app);
  const wsHub = createWsHub({ server, env, redis });
  wsHubRef.current = wsHub;
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  return {
    instanceId,
    app,
    server,
    wsHub,
    simulator,
    coordinator,
    wsUrl: `ws://127.0.0.1:${port}`,
    async stop() {
      simulator.stopAll();
      await wsHub.close();
      await new Promise((r) => server.close(r));
    }
  };
}

let mongod;
let broker;
let inst1;
let inst2;
let fanToken;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  await ensureIndexes(models);
  broker = createSharedFakeRedisBroker();
  inst1 = await bootReplica({ instanceId: 'api-1', redis: broker.makeClient(), mongoUri: mongod.getUri() });
  inst2 = await bootReplica({ instanceId: 'api-2', redis: broker.makeClient(), mongoUri: mongod.getUri() });
});

beforeEach(async () => {
  broker.setOutage(false);
  broker.resetRateLimits();
  await Promise.all([
    models.User.deleteMany({}),
    models.Match.deleteMany({}),
    models.Ball.deleteMany({}),
    models.OverSummary.deleteMany({}),
    models.Prediction.deleteMany({}),
    models.ChatMessage.deleteMany({})
  ]);
  await ensureDemoMatch({ demoMatchId: 'demo', demoOversPerInnings: 20, simulatorIntervalMs: 2500 });
  const signup = await request(inst1.app)
    .post('/api/auth/signup')
    .send({ name: 'MultiFan', email: 'multifan@example.com', password: 'password123' });
  fanToken = signup.body.token;
});

afterAll(async () => {
  await inst1?.stop();
  await inst2?.stop();
  await disconnectDB();
  if (mongod) await mongod.stop();
});

describe('G1: Two Independent WS Backend Instances (Simulated Redis Pub/Sub Broker)', () => {
  it('fans out balls from authoritative writer (inst1) to clients on both inst1 and inst2 with identical increasing seq', async () => {
    const seq1 = [];
    const seq2 = [];

    const ws1 = new WebSocket(`${inst1.wsUrl}/ws?matchId=demo&since=0`);
    const ws2 = new WebSocket(`${inst2.wsUrl}/ws?matchId=demo&since=0`);
    await Promise.all([new Promise((r) => ws1.once('open', r)), new Promise((r) => ws2.once('open', r))]);

    ws1.on('message', (raw) => {
      const m = JSON.parse(raw.toString());
      if (m.type === 'ball') seq1.push(m.seq);
    });
    ws2.on('message', (raw) => {
      const m = JSON.parse(raw.toString());
      if (m.type === 'ball') seq2.push(m.seq);
    });
    await new Promise((r) => setTimeout(r, 60));

    // Only inst1 writes deliveries (single authoritative simulator)
    await inst1.simulator.stepBall('demo', { runsOffBat: 1, extrasType: 'none' });
    await inst1.simulator.stepBall('demo', { runsOffBat: 4, extrasType: 'none' });
    await inst1.simulator.stepBall('demo', { runsOffBat: 6, extrasType: 'none' });

    await new Promise((r) => setTimeout(r, 120));
    ws1.close();
    ws2.close();

    expect(seq1).toEqual([1, 2, 3]);
    expect(seq2).toEqual([1, 2, 3]);
  });

  it('replays missed balls seamlessly when a client disconnects from inst1 and reconnects to inst2', async () => {
    await inst1.simulator.stepBall('demo', { runsOffBat: 1, extrasType: 'none' }); // seq 1
    await inst1.simulator.stepBall('demo', { runsOffBat: 2, extrasType: 'none' }); // seq 2
    await inst1.simulator.stepBall('demo', { runsOffBat: 4, extrasType: 'none' }); // seq 3
    await inst1.simulator.stepBall('demo', { runsOffBat: 6, extrasType: 'none' }); // seq 4

    const replayedOnInst2 = [];
    const ws2 = new WebSocket(`${inst2.wsUrl}/ws?matchId=demo&since=1`);
    const synced = new Promise((res) => {
      ws2.on('message', (raw) => {
        const m = JSON.parse(raw.toString());
        if (m.type === 'ball') replayedOnInst2.push(m.seq);
        if (m.type === 'sync') res(m);
      });
    });

    await synced;
    ws2.close();
    expect(replayedOnInst2).toEqual([2, 3, 4]);
  });

  it('preserves balls in MongoDB during Redis Pub/Sub outage so clients catch up with zero loss', async () => {
    broker.setOutage(true);
    await inst1.simulator.stepBall('demo', { runsOffBat: 4, extrasType: 'none' }); // seq 1
    await inst1.simulator.stepBall('demo', { runsOffBat: 6, extrasType: 'none' }); // seq 2
    broker.setOutage(false);

    // Client reconnects to inst2 after outage ends -> recovers both balls cleanly from MongoDB
    const recovered = [];
    const ws2 = new WebSocket(`${inst2.wsUrl}/ws?matchId=demo&since=0`);
    const synced = new Promise((res) => {
      ws2.on('message', (raw) => {
        const m = JSON.parse(raw.toString());
        if (m.type === 'ball') recovered.push(m.seq);
        if (m.type === 'sync') res(m);
      });
    });
    await synced;
    ws2.close();

    expect(recovered).toEqual([1, 2]);
  });

  it('shares chat sliding-window rate limit (5/10s) and prediction locks across both instances', async () => {
    // 3 chat messages on inst1 + 2 on inst2 = 5 allowed; 6th on inst1 MUST be 429!
    for (let i = 1; i <= 3; i += 1) {
      const r = await request(inst1.app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: `inst1 msg ${i}` });
      expect(r.status).toBe(201);
    }
    for (let i = 1; i <= 2; i += 1) {
      const r = await request(inst2.app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: `inst2 msg ${i}` });
      expect(r.status).toBe(201);
    }
    const sixth = await request(inst1.app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'inst1 over limit!' });
    expect(sixth.status).toBe(429);

    // Ball 1 committed on inst1 locks predictions on inst2 immediately!
    await inst1.simulator.stepBall('demo', { runsOffBat: 1, extrasType: 'none' });
    const lateOnInst2 = await request(inst2.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(lateOnInst2.status).toBe(409);
    expect(lateOnInst2.body.code).toBe('PREDICTION_LOCKED');
  });
});
