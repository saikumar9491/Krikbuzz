import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB, ensureIndexes } from '../src/config/db.js';
import * as models from '../src/models/index.js';
import { createMatchSimulator, ensureDemoMatch } from '../src/simulator/matchSimulator.js';

let mongod;
const testEnv = { demoMatchId: 'demo', demoOversPerInnings: 20, simulatorIntervalMs: 2500 };

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
  await ensureIndexes(models);
});

beforeEach(async () => {
  await Promise.all([
    models.Match.deleteMany({}),
    models.Ball.deleteMany({}),
    models.OverSummary.deleteMany({})
  ]);
  await ensureDemoMatch(testEnv);
});

afterAll(async () => {
  await disconnectDB();
  if (mongod) await mongod.stop();
});

describe('Phase 3: Persistent Simulator Recovery & Concurrency', () => {
  it('restores match state and strictly increasing seq after simulated restart', async () => {
    const sim1 = createMatchSimulator({ env: testEnv });
    await sim1.stepBall('demo', { runsOffBat: 4, extrasType: 'none' });
    await sim1.stepBall('demo', { runsOffBat: 0, extrasType: 'wide', extrasRuns: 1 });
    await sim1.stepBall('demo', { runsOffBat: 6, extrasType: 'none' });
    sim1.stopAll();

    // Brand new simulator instance simulates process restart against the same MongoDB
    const sim2 = createMatchSimulator({ env: testEnv });
    const next = await sim2.stepBall('demo', { runsOffBat: 2, extrasType: 'none' });
    sim2.stopAll();

    expect(next.ball.seq).toBe(4);
    expect(next.match.lastSeq).toBe(4);
    expect(next.match.scorecard.runs).toBe(13); // 4 + 1 (wd) + 6 + 2
    expect(next.match.scorecard.overs).toBe('0.3'); // 3 legal balls only
  });

  it('serializes concurrent stepBall calls without overlapping seq numbers or gaps', async () => {
    const sim = createMatchSimulator({ env: testEnv });
    const results = await Promise.all(
      Array.from({ length: 8 }, () => sim.stepBall('demo', { runsOffBat: 1, extrasType: 'none' }))
    );
    sim.stopAll();

    const seqs = results.map((r) => r.ball.seq).sort((a, b) => a - b);
    expect(seqs).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);

    const storedBalls = await models.Ball.find({ matchId: 'demo' }).sort({ seq: 1 }).lean();
    expect(storedBalls.map((b) => b.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);

    // Over 1 summary (6 legal balls of 1 run) must be accurate and include extras when present
    const over1 = await models.OverSummary.findOne({ matchId: 'demo', cycleNumber: 1, innings: 1, over: 1 }).lean();
    expect(over1).not.toBeNull();
    expect(over1.runs).toBe(6);
    expect(over1.bucket).toBe('6-10');
  });

  it('includes extras inside OverSummary total runs', async () => {
    const sim = createMatchSimulator({ env: testEnv });
    // 1 wide + 6 legal singles = 7 total runs in over 1
    await sim.stepBall('demo', { runsOffBat: 0, extrasType: 'wide', extrasRuns: 1 });
    for (let i = 0; i < 6; i += 1) {
      await sim.stepBall('demo', { runsOffBat: 1, extrasType: 'none' });
    }
    sim.stopAll();

    const over1 = await models.OverSummary.findOne({ matchId: 'demo', cycleNumber: 1, innings: 1, over: 1 }).lean();
    expect(over1.runs).toBe(7);
    expect(over1.legalBalls).toBe(6);
    expect(over1.bucket).toBe('6-10');
  });
});
