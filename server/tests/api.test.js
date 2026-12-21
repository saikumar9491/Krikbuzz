import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { WebSocket } from 'ws';
import { connectDB, disconnectDB, ensureIndexes } from '../src/config/db.js';
import * as models from '../src/models/index.js';
import { createServerInstance } from '../src/server.js';
import { ensureDemoMatch } from '../src/simulator/matchSimulator.js';

let mongod;
let instance;
let baseUrl;
let wsUrl;
let adminToken;
let fanToken;
let fan2Token;

async function clearDb() {
  await Promise.all([
    models.User.deleteMany({}),
    models.Match.deleteMany({}),
    models.Ball.deleteMany({}),
    models.OverSummary.deleteMany({}),
    models.Prediction.deleteMany({}),
    models.LeaderboardEntry.deleteMany({}),
    models.ChatMessage.deleteMany({})
  ]);
}

async function seedUsersAndDemo() {
  const env = instance.env;
  await ensureDemoMatch(env);

  const adminHash = await bcrypt.hash('AdminPass123!', env.bcryptRounds);
  await models.User.create({
    name: 'Admin User',
    email: 'admin@krikbuzz.live',
    passwordHash: adminHash,
    role: 'admin'
  });

  const adminRes = await request(instance.app)
    .post('/api/auth/login')
    .send({ email: 'admin@krikbuzz.live', password: 'AdminPass123!' });
  adminToken = adminRes.body.token;

  const fanRes = await request(instance.app)
    .post('/api/auth/signup')
    .send({ name: 'Priya', email: 'priya@example.com', password: 'password123', role: 'admin' });
  fanToken = fanRes.body.token;

  const fan2Res = await request(instance.app)
    .post('/api/auth/signup')
    .send({ name: 'Rohan', email: 'rohan@example.com', password: 'password123' });
  fan2Token = fan2Res.body.token;

  return { fanSignupBody: fanRes.body };
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  await ensureIndexes(models);

  instance = await createServerInstance({
    nodeEnv: 'test',
    mongoUri: mongod.getUri(),
    jwtSecret: 'test-secret-for-krikbuzz-live-suite-123456',
    simulatorAutostart: false,
    demoOversPerInnings: 3,
    aiProvider: 'none',
    redisUrl: '',
    chatRateLimitMax: 5,
    chatRateLimitWindowMs: 10000
  });

  await new Promise((resolve) => instance.server.listen(0, '127.0.0.1', resolve));
  const { port } = instance.server.address();
  baseUrl = `http://127.0.0.1:${port}`;
  wsUrl = `ws://127.0.0.1:${port}`;
});

beforeEach(async () => {
  instance.chatRateLimiter.reset();
  instance.askRateLimiter.reset();
  await clearDb();
  await seedUsersAndDemo();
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

describe('API Contract & Mandatory Requirements (M1–M6)', () => {
  it('GET /api/health returns exact {"status":"ok"}', async () => {
    const res = await request(instance.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('M1: enforces auth, ignores role escalation on signup, and restricts /simulate to admin', async () => {
    // Public signup with role:'admin' must still yield role:'fan'
    const signup = await request(instance.app).post('/api/auth/signup').send({
      name: 'Sneaky Fan',
      email: 'sneaky@example.com',
      password: 'password123',
      role: 'admin'
    });
    expect(signup.status).toBe(201);
    expect(signup.body.user.role).toBe('fan');
    expect(signup.body.token).toBeTruthy();

    // Unauthenticated simulate -> 401
    const unauth = await request(instance.app).post('/api/matches/demo/simulate').send({});
    expect(unauth.status).toBe(401);

    // Fan simulate -> 403
    const asFan = await request(instance.app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({});
    expect(asFan.status).toBe(403);

    // Admin simulate -> 200
    const asAdmin = await request(instance.app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'ball', delivery: { runsOffBat: 4, extrasType: 'none' } });
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.balls).toHaveLength(1);
    expect(asAdmin.body.balls[0].seq).toBe(1);
  });

  it('M2: stores strictly increasing seq and serves catch-up balls via GET /balls?since=', async () => {
    const matchesRes = await request(instance.app).get('/api/matches');
    expect(matchesRes.status).toBe(200);
    expect(matchesRes.body.matches.some((m) => m.matchId === 'demo')).toBe(true);

    // Bowl 5 deliveries (including a wide to verify legal-ball-only overs)
    const deliveries = [
      { runsOffBat: 1, extrasType: 'none' },
      { runsOffBat: 0, extrasType: 'wide', extrasRuns: 1 },
      { runsOffBat: 4, extrasType: 'none' },
      { runsOffBat: 6, extrasType: 'none' },
      { runsOffBat: 0, extrasType: 'none' }
    ];
    for (const d of deliveries) {
      await instance.simulator.stepBall('demo', d);
    }

    const resAll = await request(instance.app).get('/api/matches/demo/balls?since=0');
    expect(resAll.status).toBe(200);
    expect(resAll.body.balls.map((b) => b.seq)).toEqual([1, 2, 3, 4, 5]);
    expect(resAll.body.balls[4].snapshot.runs).toBe(12);
    expect(resAll.body.balls[4].snapshot.overs).toBe('0.4'); // 4 legal balls + 1 wide

    const resSince = await request(instance.app).get('/api/matches/demo/balls?since=2');
    expect(resSince.status).toBe(200);
    expect(resSince.body.balls.map((b) => b.seq)).toEqual([3, 4, 5]);
  });

  it('M3: replays missed balls strictly in order before live balls with zero duplicates', async () => {
    // Persist initial 4 balls
    for (let i = 0; i < 4; i += 1) {
      await instance.simulator.stepBall('demo', { runsOffBat: 1, extrasType: 'none' });
    }

    // Reconnect client claiming last seen seq=1 (misses 2, 3, 4)
    const received = [];
    const ws = new WebSocket(`${wsUrl}/ws?matchId=demo&since=1`);

    const synced = new Promise((resolve) => {
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') received.push(msg);
        if (msg.type === 'sync') resolve(msg);
      });
    });

    await synced;
    expect(received.map((m) => m.seq)).toEqual([2, 3, 4]);

    // Trigger 2 live balls
    const gotLive = new Promise((resolve) => {
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball' && msg.seq === 6) resolve();
      });
    });

    await instance.simulator.stepBall('demo', { runsOffBat: 4, extrasType: 'none' });
    await instance.simulator.stepBall('demo', { runsOffBat: 6, extrasType: 'none' });
    await gotLive;

    ws.close();
    expect(received.map((m) => m.seq)).toEqual([2, 3, 4, 5, 6]);
  });

  it('M3: delivers live balls to 50 concurrent WebSocket clients within 1 second', async () => {
    const clientCount = 50;
    const sockets = [];
    const arrivals = new Map();

    const opens = [];
    for (let i = 0; i < clientCount; i += 1) {
      const ws = new WebSocket(`${wsUrl}/ws?matchId=demo&since=0`);
      sockets.push(ws);
      opens.push(new Promise((res) => ws.once('open', res)));
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball' && msg.seq === 1) {
          arrivals.set(i, performance.now());
        }
      });
    }

    await Promise.all(opens);
    // Allow sync completion
    await new Promise((r) => setTimeout(r, 100));

    const start = performance.now();
    await instance.simulator.stepBall('demo', { runsOffBat: 6, extrasType: 'none' });

    const deadline = Date.now() + 2000;
    while (arrivals.size < clientCount && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 10));
    }

    for (const ws of sockets) ws.close();

    expect(arrivals.size).toBe(clientCount);
    const maxLatency = Math.max(...arrivals.values()) - start;
    expect(maxLatency).toBeLessThan(1000);
  });

  it('M4: prevents duplicate predictions under race conditions, locks started overs, and scores 10/3/0', async () => {
    // Concurrent duplicate submissions for innings 1, over 1 -> exactly ONE 201, rest 409
    const attempts = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(instance.app)
          .post('/api/matches/demo/predictions')
          .set('Authorization', `Bearer ${fanToken}`)
          .send({ innings: 1, over: 1, bucket: '6-10' })
      )
    );
    const statuses = attempts.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);

    // Second fan picks adjacent bucket '0-5'
    const p2 = await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(p2.status).toBe(201);

    // Invalid bucket rejected
    const badBucket = await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 2, bucket: '99+' });
    expect(badBucket.status).toBe(400);

    // Start over 1 with first ball -> predictions for over 1 must now be locked (409)
    await instance.simulator.stepBall('demo', { runsOffBat: 2, extrasType: 'none' });
    const locked = await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(locked.status).toBe(409);

    // Finish over 1 with 8 total runs (2 + 1 + 1 + 2 + 1 + 1 = 8 -> bucket '6-10')
    for (const r of [1, 1, 2, 1, 1]) {
      await instance.simulator.stepBall('demo', { runsOffBat: r, extrasType: 'none' });
    }

    // Wait briefly for async settlement hook
    await new Promise((r) => setTimeout(r, 150));

    const lbRes = await request(instance.app).get('/api/matches/demo/leaderboard');
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.leaderboard).toHaveLength(2);
    expect(lbRes.body.leaderboard[0].name).toBe('Priya');
    expect(lbRes.body.leaderboard[0].points).toBe(10); // exact match 6-10
    expect(lbRes.body.leaderboard[1].name).toBe('Rohan');
    expect(lbRes.body.leaderboard[1].points).toBe(3); // adjacent 0-5 vs 6-10
  });

  it('M5: enforces 5 messages per 10 seconds rate limit (429) and blocks abuse (422)', async () => {
    // Abusive message -> 422 (sent by fan2 so rate-limit check protects AI quota without affecting fan1)
    const abusive = await request(instance.app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ text: 'You are a total idiot and asshole!' });
    expect(abusive.status).toBe(422);

    // 5 clean messages from fan1 pass
    for (let i = 1; i <= 5; i += 1) {
      const ok = await request(instance.app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: `Great shot #${i}!` });
      expect(ok.status).toBe(201);
    }

    // 6th message within 10s -> 429
    const limited = await request(instance.app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'One more message too fast' });
    expect(limited.status).toBe(429);
    expect(limited.headers['retry-after']).toBeTruthy();
  });

  it('M6a & G2: broadcasts ball immediately without waiting for AI and creates 3-highlight innings summary', async () => {
    const events = [];
    const ws = new WebSocket(`${wsUrl}/ws?matchId=demo&since=0`);
    await new Promise((res) => ws.once('open', res));
    ws.on('message', (raw) => {
      events.push(JSON.parse(raw.toString()));
    });

    // Wait for initial sync
    await new Promise((r) => setTimeout(r, 80));

    // demoOversPerInnings in test env is 3 -> 18 legal balls end innings 1
    for (let i = 0; i < 18; i += 1) {
      await instance.simulator.stepBall('demo', { runsOffBat: i % 2 === 0 ? 4 : 1, extrasType: 'none' });
    }

    // Wait briefly for async G2 innings summary persistence & WS broadcast
    await new Promise((r) => setTimeout(r, 250));
    ws.close();

    const ballEvents = events.filter((e) => e.type === 'ball');
    expect(ballEvents.map((e) => e.seq)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));

    const summaryEvent = events.find((e) => e.type === 'innings_summary');
    expect(summaryEvent).toBeTruthy();
    expect(summaryEvent.summary.highlights).toHaveLength(3);

    const matchAfter = await models.Match.findOne({ matchId: 'demo' }).lean();
    expect(matchAfter.innings).toBe(2);
    expect(matchAfter.target).toBe(46); // 9*(4+1) = 45 -> target 46
    expect(matchAfter.inningsSummaries).toHaveLength(1);
    expect(matchAfter.inningsSummaries[0].highlights).toHaveLength(3);
  });

  it('M6b: Ask the match grounds answers in stored data and refuses out-of-scope questions', async () => {
    await instance.simulator.stepBall('demo', { runsOffBat: 4, extrasType: 'none' });
    await instance.simulator.stepBall('demo', { runsOffBat: 6, extrasType: 'none' });

    const topScorer = await request(instance.app)
      .post('/api/matches/demo/ask')
      .send({ question: 'Who is the top scorer?' });
    expect(topScorer.status).toBe(200);
    expect(topScorer.body.answer).toContain('R. Sharma');
    expect(topScorer.body.answer).toContain('10 runs');

    const weather = await request(instance.app)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the weather forecast and crowd attendance today?' });
    expect(weather.status).toBe(200);
    expect(weather.body.answer.toLowerCase()).toMatch(/only answer|do not have data|cannot answer/);
  });
});
