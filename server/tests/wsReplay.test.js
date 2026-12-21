import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { WebSocket } from 'ws';
import { connectDB, disconnectDB, ensureIndexes } from '../src/config/db.js';
import * as models from '../src/models/index.js';
import { createServerInstance } from '../src/server.js';
import { ensureDemoMatch } from '../src/simulator/matchSimulator.js';
import { createInitialMatchData } from '../src/engine/scoringEngine.js';

let mongod;
let instance;
let wsUrl;

async function startFreshServer() {
  const inst = await createServerInstance({
    nodeEnv: 'test',
    mongoUri: mongod.getUri(),
    jwtSecret: 'phase-4-ws-replay-test-secret-key-123456',
    simulatorAutostart: false,
    aiProvider: 'none',
    redisUrl: ''
  });
  await new Promise((resolve) => inst.server.listen(0, '127.0.0.1', resolve));
  return inst;
}

async function stopServer(inst) {
  if (!inst) return;
  inst.simulator.stopAll();
  await inst.wsHub.close();
  await new Promise((resolve) => inst.server.close(() => resolve()));
  await inst.redis.close();
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  await ensureIndexes(models);
  instance = await startFreshServer();
  wsUrl = `ws://127.0.0.1:${instance.server.address().port}`;
});

beforeEach(async () => {
  await Promise.all([
    models.Match.deleteMany({}),
    models.Ball.deleteMany({}),
    models.OverSummary.deleteMany({})
  ]);
  await ensureDemoMatch(instance.env);
});

afterAll(async () => {
  await stopServer(instance);
  await disconnectDB();
  if (mongod) await mongod.stop();
});

describe('Phase 4: Native WebSocket Hub & Ordered Reconnect Replay', () => {
  it('rejects invalid matchId and since query parameters with close code 1008', async () => {
    const cases = [
      `${wsUrl}/ws?matchId=bad!id&since=0`,
      `${wsUrl}/ws?matchId=demo&since=abc`,
      `${wsUrl}/ws?matchId=demo&since=-5`
    ];

    for (const url of cases) {
      const code = await new Promise((resolve) => {
        const ws = new WebSocket(url);
        ws.on('close', (c) => resolve(c));
        ws.on('error', () => {});
      });
      expect(code).toBe(1008);
    }
  });

  it('isolates match-specific subscriptions so events never cross matches', async () => {
    await models.Match.create(
      createInitialMatchData({ matchId: 'match-b', title: 'England vs SA', oversPerInnings: 20 })
    );

    const demoEvents = [];
    const matchBEvents = [];

    const wsDemo = new WebSocket(`${wsUrl}/ws?matchId=demo&since=0`);
    const wsB = new WebSocket(`${wsUrl}/ws?matchId=match-b&since=0`);
    await Promise.all([
      new Promise((r) => wsDemo.once('open', r)),
      new Promise((r) => wsB.once('open', r))
    ]);

    wsDemo.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'ball') demoEvents.push(msg);
    });
    wsB.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'ball') matchBEvents.push(msg);
    });

    await new Promise((r) => setTimeout(r, 60));

    await instance.simulator.stepBall('demo', { runsOffBat: 4, extrasType: 'none' });
    await instance.simulator.stepBall('match-b', { runsOffBat: 6, extrasType: 'none' });
    await new Promise((r) => setTimeout(r, 100));

    wsDemo.close();
    wsB.close();

    expect(demoEvents.map((e) => e.matchId)).toEqual(['demo']);
    expect(demoEvents[0].ball.runsOffBat).toBe(4);
    expect(matchBEvents.map((e) => e.matchId)).toEqual(['match-b']);
    expect(matchBEvents[0].ball.runsOffBat).toBe(6);
  });

  it('buffers and delivers live events generated DURING replay in strict order with zero duplicates', async () => {
    // Seed 5 initial balls
    for (let i = 0; i < 5; i += 1) {
      await instance.simulator.stepBall('demo', { runsOffBat: 1, extrasType: 'none' });
    }

    const receivedSeqs = [];
    const ws = new WebSocket(`${wsUrl}/ws?matchId=demo&since=1`);
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'ball') receivedSeqs.push(msg.seq);
    });

    // Fire 3 live balls concurrently right as replay starts
    await Promise.all([
      instance.simulator.stepBall('demo', { runsOffBat: 2, extrasType: 'none' }),
      instance.simulator.stepBall('demo', { runsOffBat: 4, extrasType: 'none' }),
      instance.simulator.stepBall('demo', { runsOffBat: 6, extrasType: 'none' })
    ]);

    const deadline = Date.now() + 2000;
    while (receivedSeqs.length < 7 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 15));
    }

    ws.close();
    // Missed [2, 3, 4, 5] + live [6, 7, 8] -> strictly ordered with zero duplicates
    expect(receivedSeqs).toEqual([2, 3, 4, 5, 6, 7, 8]);
  });

  it('recovers cleanly with ordered replay across a full HTTP + WebSocket server restart', async () => {
    for (let i = 0; i < 3; i += 1) {
      await instance.simulator.stepBall('demo', { runsOffBat: 1, extrasType: 'none' });
    }

    // Stop server completely (simulated crash/restart)
    await stopServer(instance);

    // Restart fresh server & WS hub on same MongoDB
    instance = await startFreshServer();
    wsUrl = `ws://127.0.0.1:${instance.server.address().port}`;

    // Advance 2 balls after restart
    await instance.simulator.stepBall('demo', { runsOffBat: 4, extrasType: 'none' });
    await instance.simulator.stepBall('demo', { runsOffBat: 6, extrasType: 'none' });

    // Reconnecting fan only saw up to seq=2 before restart
    const replayed = [];
    const ws = new WebSocket(`${wsUrl}/ws?matchId=demo&since=2`);
    const synced = new Promise((resolve) => {
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') replayed.push(msg.seq);
        if (msg.type === 'sync') resolve(msg);
      });
    });

    const syncMsg = await synced;
    ws.close();

    expect(replayed).toEqual([3, 4, 5]);
    expect(syncMsg.lastSeq).toBe(5);
    expect(syncMsg.replayed).toBe(3);
  });

  it('delivers every live ball to 50 simultaneous clients within 1s with broadcastAt metadata', async () => {
    const clientCount = 50;
    const sockets = [];
    const latencies = [];

    const opens = [];
    for (let i = 0; i < clientCount; i += 1) {
      const ws = new WebSocket(`${wsUrl}/ws?matchId=demo&since=0`);
      sockets.push(ws);
      opens.push(new Promise((r) => ws.once('open', r)));
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball' && msg.seq === 1) {
          expect(msg.matchId).toBe('demo');
          expect(typeof msg.broadcastAt).toBe('number');
          latencies.push(Math.max(0, Date.now() - msg.broadcastAt));
        }
      });
    }

    await Promise.all(opens);
    await new Promise((r) => setTimeout(r, 100));

    await instance.simulator.stepBall('demo', { runsOffBat: 6, extrasType: 'none' });

    const deadline = Date.now() + 2000;
    while (latencies.length < clientCount && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 10));
    }
    for (const ws of sockets) ws.close();

    expect(latencies).toHaveLength(clientCount);
    expect(Math.max(...latencies)).toBeLessThan(1000);
  });
});
