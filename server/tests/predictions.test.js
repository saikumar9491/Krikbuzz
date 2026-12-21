import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { WebSocket } from 'ws';
import { connectDB, disconnectDB, ensureIndexes } from '../src/config/db.js';
import * as models from '../src/models/index.js';
import { createServerInstance } from '../src/server.js';
import { ensureDemoMatch } from '../src/simulator/matchSimulator.js';
import { settleCompletedOver } from '../src/services/predictionService.js';

let mongod;
let instance;
let wsUrl;
let fan1Token;
let fan2Token;
let fan3Token;

async function clearDb() {
  await Promise.all([
    models.User.deleteMany({}),
    models.Match.deleteMany({}),
    models.Ball.deleteMany({}),
    models.OverSummary.deleteMany({}),
    models.Prediction.deleteMany({}),
    models.LeaderboardEntry.deleteMany({})
  ]);
}

async function setup() {
  await ensureDemoMatch(instance.env);
  const f1 = await request(instance.app)
    .post('/api/auth/signup')
    .send({ name: 'Asha', email: 'asha@example.com', password: 'password123' });
  const f2 = await request(instance.app)
    .post('/api/auth/signup')
    .send({ name: 'Bala', email: 'bala@example.com', password: 'password123' });
  const f3 = await request(instance.app)
    .post('/api/auth/signup')
    .send({ name: 'Chetan', email: 'chetan@example.com', password: 'password123' });
  fan1Token = f1.body.token;
  fan2Token = f2.body.token;
  fan3Token = f3.body.token;
}

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  await ensureIndexes(models);

  instance = await createServerInstance({
    nodeEnv: 'test',
    mongoUri: mongod.getUri(),
    jwtSecret: 'phase-5-predictions-test-secret-1234567890',
    simulatorAutostart: false,
    demoOversPerInnings: 2,
    aiProvider: 'none',
    redisUrl: ''
  });

  await new Promise((resolve) => instance.server.listen(0, '127.0.0.1', resolve));
  wsUrl = `ws://127.0.0.1:${instance.server.address().port}`;
});

beforeEach(async () => {
  await clearDb();
  await setup();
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

describe('Phase 5: Over Predictions, Idempotent Settlement & Live Leaderboard', () => {
  it('rejects unauthorized requests (401) and invalid buckets (400)', async () => {
    const unauth = await request(instance.app)
      .post('/api/matches/demo/predictions')
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(unauth.status).toBe(401);

    const bad = await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ innings: 1, over: 1, bucket: '10-20' });
    expect(bad.status).toBe(400);
  });

  it('locks predictions immediately after an illegal first delivery (wide) and blocks duplicates concurrently', async () => {
    // 5 concurrent duplicate submissions -> 1x 201, 4x 409
    const race = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(instance.app)
          .post('/api/matches/demo/predictions')
          .set('Authorization', `Bearer ${fan1Token}`)
          .send({ innings: 1, over: 1, bucket: '6-10' })
      )
    );
    expect(race.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);

    // First delivery is a WIDE (illegal!) -> over 1 MUST still lock immediately
    await instance.simulator.stepBall('demo', { runsOffBat: 0, extrasType: 'wide', extrasRuns: 1 });

    const late = await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(late.status).toBe(409);

    // Upcoming over 2 MUST still be open during over 1
    const nextOver = await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ innings: 1, over: 2, bucket: '11+' });
    expect(nextOver.status).toBe(201);
  });

  it('scores exact (10), adjacent (3), non-adjacent (0), includes extras, and guarantees idempotent settlement', async () => {
    await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ innings: 1, over: 1, bucket: '11+' }); // exact -> 10
    await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ innings: 1, over: 1, bucket: '6-10' }); // adjacent -> 3
    await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan3Token}`)
      .send({ innings: 1, over: 1, bucket: '0-5' }); // distance 2 -> 0

    // Over 1: 1 wide (1) + 1 no-ball (1) + 6 legal balls (4,1,2,1,1,1 = 10) => total 12 runs ('11+')
    await instance.simulator.stepBall('demo', { runsOffBat: 0, extrasType: 'wide', extrasRuns: 1 });
    await instance.simulator.stepBall('demo', { runsOffBat: 0, extrasType: 'noBall', extrasRuns: 1 });
    for (const r of [4, 1, 2, 1, 1, 1]) {
      await instance.simulator.stepBall('demo', { runsOffBat: r, extrasType: 'none' });
    }

    await new Promise((r) => setTimeout(r, 150));

    // Repeated settlement MUST be idempotent (no duplicate points)
    const repeat = await settleCompletedOver({
      matchId: 'demo',
      cycleNumber: 1,
      innings: 1,
      over: 1,
      runs: 12,
      bucket: '11+',
      legalBalls: 6
    });
    expect(repeat.alreadySettled).toBe(true);

    const lbRes = await request(instance.app).get('/api/matches/demo/leaderboard');
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.leaderboard.map((e) => [e.name, e.points, e.exactHits, e.adjacentHits])).toEqual([
      ['Asha', 10, 1, 0],
      ['Bala', 3, 0, 1],
      ['Chetan', 0, 0, 0]
    ]);
  });

  it('voids predictions for incomplete overs (innings ends mid-over) and awards 0 points', async () => {
    await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });

    // 10 wickets end innings 1 mid-over (only 10 wickets -> wait: over 1 completes at ball 6, so predict over 2!)
    for (let i = 0; i < 6; i += 1) {
      await instance.simulator.stepBall('demo', { runsOffBat: 0, extrasType: 'none' });
    }
    await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ innings: 1, over: 2, bucket: '0-5' });

    // Chase/all-out ends innings 1 after 10 wickets? Actually let's test chase in innings 2:
    // Finish over 2 (6 dots -> inn1 ends 0/0, target 1)
    for (let i = 0; i < 6; i += 1) {
      await instance.simulator.stepBall('demo', { runsOffBat: 0, extrasType: 'none' });
    }
    await new Promise((r) => setTimeout(r, 150));

    // Innings 2 target is 1! Predict over 1 of innings 2, then chase it on ball 1 (incomplete over!)
    const inn2Pred = await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan3Token}`)
      .send({ innings: 2, over: 1, bucket: '0-5' });
    expect(inn2Pred.status).toBe(201);

    // Ball 1 of innings 2 scores 4 -> match ends mid-over (legalBalls=1 < 6) -> cycle rolls over to 2!
    await instance.simulator.stepBall('demo', { runsOffBat: 4, extrasType: 'none' });
    await new Promise((r) => setTimeout(r, 150));

    const myPreds = await request(instance.app)
      .get('/api/matches/demo/predictions/me')
      .set('Authorization', `Bearer ${fan3Token}`);
    expect(myPreds.body.predictions[0].status).toBe('void');
    expect(myPreds.body.predictions[0].pointsAwarded).toBe(0);

    // Verify match-cycle rollover allows predicting over 1 again in cycle 2!
    const cycle2Pred = await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(cycle2Pred.status).toBe(201);
    expect(cycle2Pred.body.prediction.cycleNumber).toBe(2);
  });

  it('broadcasts prediction_locked, prediction_open, prediction_result, and leaderboard WS events', async () => {
    await request(instance.app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan1Token}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });

    const types = [];
    const ws = new WebSocket(`${wsUrl}/ws?matchId=demo&since=0`);
    await new Promise((r) => ws.once('open', r));
    ws.on('message', (raw) => {
      types.push(JSON.parse(raw.toString()).type);
    });
    await new Promise((r) => setTimeout(r, 60));

    for (let i = 0; i < 6; i += 1) {
      await instance.simulator.stepBall('demo', { runsOffBat: 1, extrasType: 'none' });
    }
    await new Promise((r) => setTimeout(r, 200));
    ws.close();

    expect(types).toContain('prediction_locked');
    expect(types).toContain('prediction_open');
    expect(types).toContain('prediction_result');
    expect(types).toContain('leaderboard');
  });
});
