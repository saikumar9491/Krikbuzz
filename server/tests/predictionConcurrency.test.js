import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB, ensureIndexes } from '../src/config/db.js';
import * as models from '../src/models/index.js';
import { createMatchCoordinator } from '../src/utils/matchCoordinator.js';
import { createMatchSimulator, ensureDemoMatch } from '../src/simulator/matchSimulator.js';
import { submitPrediction, settleCompletedOver } from '../src/services/predictionService.js';
import { getMatchLeaderboard } from '../src/services/leaderboardService.js';

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/**
 * Atomic in-memory mock implementing Redis SET NX PX + Lua release-if-owner EVAL
 * to deterministically verify cross-instance mutual exclusion without a live Redis server.
 */
function createMockAtomicRedis() {
  const store = new Map();
  return {
    async set(key, value, mode, ttlMs, nx) {
      if (nx === 'NX') {
        const entry = store.get(key);
        if (entry && entry.expiresAt > Date.now()) return null;
      }
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
      return 'OK';
    },
    async eval(_script, _numKeys, key, expectedToken) {
      const entry = store.get(key);
      if (entry && entry.value === expectedToken) {
        store.delete(key);
        return 1;
      }
      return 0;
    },
    size() {
      return store.size;
    }
  };
}

let mongod;
let coordinator;
let simulator;
let fan1;
let fan2;
const testEnv = { demoMatchId: 'demo', demoOversPerInnings: 20, simulatorIntervalMs: 2500 };

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  await ensureIndexes(models);
});

beforeEach(async () => {
  await Promise.all([
    models.User.deleteMany({}),
    models.Match.deleteMany({}),
    models.Ball.deleteMany({}),
    models.OverSummary.deleteMany({}),
    models.Prediction.deleteMany({}),
    models.LeaderboardEntry.deleteMany({})
  ]);
  await ensureDemoMatch(testEnv);

  coordinator = createMatchCoordinator();
  simulator = createMatchSimulator({ env: testEnv, coordinator });

  const u1 = await models.User.create({
    name: 'Barrier Fan 1',
    email: 'bf1@example.com',
    passwordHash: 'hash',
    role: 'fan'
  });
  const u2 = await models.User.create({
    name: 'Barrier Fan 2',
    email: 'bf2@example.com',
    passwordHash: 'hash',
    role: 'fan'
  });
  fan1 = { id: String(u1._id), name: u1.name, role: 'fan' };
  fan2 = { id: String(u2._id), name: u2.name, role: 'fan' };
});

afterAll(async () => {
  simulator?.stopAll();
  await disconnectDB();
  if (mongod) await mongod.stop();
});

describe('Deterministic Prediction & Over-Lock Concurrency Audit', () => {
  it('Barrier 1: never creates a phantom prediction when ball 1 acquires lock before submitPrediction', async () => {
    const ballEntered = createDeferred();
    const releaseBall = createDeferred();

    // Hold match lock via barrier, simulating ball 1 executing inside critical section
    const ballHoldPromise = coordinator.withMatchLock('demo', async () => {
      ballEntered.resolve();
      await releaseBall.promise;
      // Commit first delivery (wide — illegal first ball!) directly as simulator would
      await models.Match.updateOne(
        { matchId: 'demo' },
        { $set: { startedOver: 1, lastSeq: 1 } }
      );
    });

    await ballEntered.promise;

    // Fire submitPrediction while lock is held — MUST block and NEVER insert a row yet
    let predictionSettled = false;
    const predPromise = submitPrediction({
      matchId: 'demo',
      user: fan1,
      innings: 1,
      over: 1,
      bucket: '6-10',
      coordinator
    })
      .then((res) => {
        predictionSettled = true;
        return { ok: true, res };
      })
      .catch((err) => {
        predictionSettled = true;
        return { ok: false, err };
      });

    // Yield microtasks deterministically — prediction MUST still be waiting & invisible in DB
    await Promise.resolve();
    await Promise.resolve();
    expect(predictionSettled).toBe(false);
    expect(await models.Prediction.countDocuments({ matchId: 'demo' })).toBe(0);

    // Release barrier so ball 1 finishes and unlocks coordinator
    releaseBall.resolve();
    await ballHoldPromise;

    const outcome = await predPromise;
    expect(outcome.ok).toBe(false);
    expect(outcome.err.statusCode).toBe(409);
    expect(outcome.err.code).toBe('PREDICTION_LOCKED');
    expect(await models.Prediction.countDocuments({ matchId: 'demo' })).toBe(0);
  });

  it('Barrier 2: commits prediction cleanly when it acquires lock before ball 1, then scores accurately', async () => {
    const predEntered = createDeferred();
    const releasePred = createDeferred();

    const predHold = coordinator.withMatchLock('demo', async () => {
      predEntered.resolve();
      await releasePred.promise;
      await models.Match.findOneAndUpdate(
        { matchId: 'demo', cycleNumber: 1, innings: 1, startedOver: { $lt: 1 } },
        { $inc: { predictionRevision: 1 } }
      );
      await models.Prediction.create({
        matchId: 'demo',
        userId: fan1.id,
        userName: fan1.name,
        cycleNumber: 1,
        innings: 1,
        over: 1,
        bucket: '6-10',
        status: 'pending'
      });
    });

    await predEntered.promise;

    // Queue ball 1 behind the lock
    const ballPromise = simulator.stepBall('demo', { runsOffBat: 2, extrasType: 'none' });
    releasePred.resolve();
    await predHold;
    const step1 = await ballPromise;
    expect(step1.match.startedOver).toBe(1);

    // Complete over 1 (2 + 1 + 1 + 2 + 1 + 1 = 8 runs -> '6-10')
    for (const r of [1, 1, 2, 1, 1]) {
      await simulator.stepBall('demo', { runsOffBat: r, extrasType: 'none' });
    }
    await settleCompletedOver({
      matchId: 'demo',
      cycleNumber: 1,
      innings: 1,
      over: 1,
      runs: 8,
      bucket: '6-10',
      legalBalls: 6,
      coordinator
    });

    const lb = await getMatchLeaderboard('demo');
    expect(lb).toHaveLength(1);
    expect(lb[0]).toMatchObject({ userId: fan1.id, points: 10, exactHits: 1 });
  });

  it('Barrier 3: rejects late prediction racing with settlement & leaderboard reads (zero phantom points)', async () => {
    // Legitimate prediction from fan1 BEFORE over 1 starts
    const legit = await submitPrediction({
      matchId: 'demo',
      user: fan1,
      innings: 1,
      over: 1,
      bucket: '6-10',
      coordinator
    });
    expect(legit.status).toBe('pending');

    // Bowl all 6 balls of over 1 (8 runs total -> '6-10')
    for (const r of [2, 1, 1, 2, 1, 1]) {
      await simulator.stepBall('demo', { runsOffBat: r, extrasType: 'none' });
    }

    // Race late prediction from fan2 against settlement & leaderboard read
    const [lateOutcome, settleOutcome] = await Promise.all([
      submitPrediction({
        matchId: 'demo',
        user: fan2,
        innings: 1,
        over: 1,
        bucket: '6-10',
        coordinator
      })
        .then(() => ({ status: 201 }))
        .catch((err) => ({ status: err.statusCode, code: err.code })),
      settleCompletedOver({
        matchId: 'demo',
        cycleNumber: 1,
        innings: 1,
        over: 1,
        runs: 8,
        bucket: '6-10',
        legalBalls: 6,
        coordinator
      })
    ]);

    expect(lateOutcome).toEqual({ status: 409, code: 'PREDICTION_LOCKED' });
    expect(settleOutcome.settledCount).toBe(1);

    const lb = await getMatchLeaderboard('demo');
    expect(lb.map((e) => [e.userId, e.points])).toEqual([[fan1.id, 10]]);
    expect(await models.Prediction.countDocuments({ userId: fan2.id })).toBe(0);
  });

  it('Barrier 4: enforces strict mutual exclusion across 2 separate backend instances via Redis distributed lock', async () => {
    const mockRedis = createMockAtomicRedis();
    const instance1 = createMatchCoordinator({ redisClient: mockRedis });
    const instance2 = createMatchCoordinator({ redisClient: mockRedis });

    let active = 0;
    let maxConcurrent = 0;
    const order = [];

    const work = (label) => async () => {
      active += 1;
      maxConcurrent = Math.max(maxConcurrent, active);
      order.push(`start:${label}`);
      await new Promise((r) => setTimeout(r, 15));
      order.push(`end:${label}`);
      active -= 1;
    };

    await Promise.all([
      instance1.withMatchLock('demo', work('inst1-a')),
      instance2.withMatchLock('demo', work('inst2-a')),
      instance1.withMatchLock('demo', work('inst1-b')),
      instance2.withMatchLock('demo', work('inst2-b'))
    ]);

    expect(maxConcurrent).toBe(1);
    expect(order).toHaveLength(8);
    expect(mockRedis.size()).toBe(0); // All distributed locks released cleanly
  });

  it('Barrier 5: allows exactly one prediction under 10 parallel duplicate requests', async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        submitPrediction({
          matchId: 'demo',
          user: fan1,
          innings: 1,
          over: 1,
          bucket: '11+',
          coordinator
        })
      )
    );

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(9);
    for (const r of rejected) {
      expect(r.reason.statusCode).toBe(409);
      expect(r.reason.code).toBe('DUPLICATE_PREDICTION');
    }
    expect(await models.Prediction.countDocuments({ matchId: 'demo', userId: fan1.id })).toBe(1);
  });
});
