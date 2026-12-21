import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { WebSocket } from 'ws';
import { connectDB, disconnectDB, ensureIndexes } from '../src/config/db.js';
import * as models from '../src/models/index.js';
import { createServerInstance } from '../src/server.js';
import { ensureDemoMatch } from '../src/simulator/matchSimulator.js';

let mongod;
let instance;
let wsUrl;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  await ensureIndexes(models);

  const slowMockAi = {
    name: 'mock-slow',
    enabled: true,
    generateText: async () => {
      await new Promise((r) => setTimeout(r, 250));
      return 'Slow AI commentary line describing the boundary.';
    }
  };

  instance = await createServerInstance({
    nodeEnv: 'test',
    mongoUri: mongod.getUri(),
    jwtSecret: 'test-secret-for-ai-non-blocking-suite-12345',
    simulatorAutostart: false,
    aiCommentaryEnabled: true,
    aiProvider: slowMockAi,
    redisUrl: ''
  });

  await ensureDemoMatch(instance.env);
  await new Promise((resolve) => instance.server.listen(0, '127.0.0.1', resolve));
  wsUrl = `ws://127.0.0.1:${instance.server.address().port}`;
});

afterAll(async () => {
  if (instance) {
    instance.simulator.stopAll();
    await instance.wsHub.close();
    await new Promise((resolve) => instance.server.close(() => resolve()));
    await instance.redis.close();
  }
  await disconnectDB();
  if (mongod) await mongod.stop();
});

describe('M6a: Non-blocking AI commentary', () => {
  it('broadcasts ball immediately before slow AI commentary finishes, then emits commentary event', async () => {
    const ws = new WebSocket(`${wsUrl}/ws?matchId=demo&since=0`);
    await new Promise((res) => ws.once('open', res));
    await new Promise((r) => setTimeout(r, 60));

    let ballArrivedAt = null;
    let commentaryArrivedAt = null;
    let commentaryPayload = null;

    const done = new Promise((resolve) => {
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball' && msg.seq === 1) {
          ballArrivedAt = performance.now();
        }
        if (msg.type === 'commentary' && msg.seq === 1) {
          commentaryArrivedAt = performance.now();
          commentaryPayload = msg;
          resolve();
        }
      });
    });

    const startedAt = performance.now();
    await instance.simulator.stepBall('demo', { runsOffBat: 4, extrasType: 'none' });
    const stepDuration = performance.now() - startedAt;

    await done;
    ws.close();

    // stepBall itself must NOT wait for the 250ms AI call
    expect(stepDuration).toBeLessThan(180);
    expect(ballArrivedAt).not.toBeNull();
    expect(commentaryArrivedAt).toBeGreaterThan(ballArrivedAt);
    expect(commentaryPayload.commentary).toBe('Slow AI commentary line describing the boundary.');

    // Persisted asynchronously on Ball document
    const stored = await models.Ball.findOne({ matchId: 'demo', seq: 1 }).lean();
    expect(stored.aiCommentary).toBe('Slow AI commentary line describing the boundary.');
    expect(stored.commentarySource).toBe('ai');
  });
});
