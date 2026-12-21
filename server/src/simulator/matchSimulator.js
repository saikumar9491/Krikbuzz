import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { OverSummary } from '../models/OverSummary.js';
import { applyDelivery, createInitialMatchData } from '../engine/scoringEngine.js';

/**
 * Ensures the always-live demo match exists in MongoDB.
 * Safe to call repeatedly across restarts; never resets existing seq/state.
 */
export async function ensureDemoMatch(env) {
  const matchId = env.demoMatchId || 'demo';
  const existing = await Match.findOne({ matchId });
  if (existing) {
    if (existing.isSimulated !== true) {
      existing.isSimulated = true;
      await Match.updateOne({ matchId }, { $set: { isSimulated: true } });
    }
    return existing;
  }

  const initial = createInitialMatchData({
    matchId,
    title: 'India vs Australia',
    venue: 'Wankhede Stadium, Mumbai',
    oversPerInnings: env.demoOversPerInnings || 20,
    intervalMs: Math.min(env.simulatorIntervalMs || 2500, 3000)
  });

  try {
    return await Match.create(initial);
  } catch (err) {
    if (err?.code === 11000) {
      return Match.findOne({ matchId });
    }
    throw err;
  }
}

export function createMatchSimulator({
  env,
  coordinator = null,
  onBallPersisted = () => {},
  onOverCompleted = () => {},
  onInningsEnded = () => {}
}) {
  const timers = new Map();
  const locks = new Map();

  async function withLock(matchId, fn) {
    if (coordinator) {
      return coordinator.withMatchLock(matchId, fn);
    }
    const prev = locks.get(matchId) || Promise.resolve();
    let release;
    const next = new Promise((resolve) => {
      release = resolve;
    });
    locks.set(matchId, prev.then(() => next));
    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (locks.get(matchId) === next) {
        locks.delete(matchId);
      }
    }
  }

  async function stepBall(matchId, deliveryOverride = null, options = {}) {
    return withLock(matchId, async () => {
      let match = await Match.findOne({ matchId });
      if (!match) {
        if (matchId === (env.demoMatchId || 'demo')) {
          match = await ensureDemoMatch(env);
        } else {
          return null;
        }
      }

      const prevStartedOver = match.startedOver || 0;
      const expectedPrevSeq = match.lastSeq || 0;
      const result = applyDelivery(match.toObject(), deliveryOverride, options);

      // 1. Persist Ball FIRST (unique index { matchId, seq } prevents duplicates)
      const ballDoc = await Ball.create(result.ballData);
      const ball = ballDoc.toObject();

      // 2. Persist updated Match state atomically with optimistic concurrency on lastSeq
      const updatedMatch = await Match.findOneAndUpdate(
        { matchId, lastSeq: expectedPrevSeq },
        {
          $set: {
            cycleNumber: result.nextMatchState.cycleNumber,
            innings: result.nextMatchState.innings,
            startedOver: result.nextMatchState.startedOver,
            currentOver: result.nextMatchState.currentOver,
            legalBallsInOver: result.nextMatchState.legalBallsInOver,
            target: result.nextMatchState.target,
            lastSeq: result.nextMatchState.lastSeq,
            scorecard: result.nextMatchState.scorecard,
            inningsData: result.nextMatchState.inningsData,
            lastResult: result.nextMatchState.lastResult
          }
        },
        { new: true }
      );

      if (!updatedMatch) {
        // Compensating rollback to preserve Ball/Match consistency if another writer raced us
        await Ball.deleteOne({ _id: ballDoc._id }).catch(() => {});
        throw new Error(`Concurrent match state mutation detected for ${matchId} at seq ${expectedPrevSeq}`);
      }

      // 3. Persist OverSummary deterministically from stored balls if over/innings ended
      let overSummary = null;
      if (result.completedOverSummary) {
        const ballsInOver = await Ball.find({
          matchId,
          cycleNumber: result.completedOverSummary.cycleNumber,
          innings: result.completedOverSummary.innings,
          over: result.completedOverSummary.over
        }).sort({ seq: 1 });

        const { runs, wickets, bucket } = result.overRunsHelper(ballsInOver);
        overSummary = await OverSummary.findOneAndUpdate(
          {
            matchId,
            cycleNumber: result.completedOverSummary.cycleNumber,
            innings: result.completedOverSummary.innings,
            over: result.completedOverSummary.over
          },
          {
            $setOnInsert: {
              battingTeam: result.completedOverSummary.battingTeam,
              bowler: result.completedOverSummary.bowler,
              runs,
              wickets,
              legalBalls: result.completedOverSummary.legalBalls,
              bucket,
              ballOutcomes: result.completedOverSummary.ballOutcomes,
              settled: false
            }
          },
          { upsert: true, new: true }
        );
      }

      const overJustLocked =
        result.ballData.over > prevStartedOver && !result.inningsEnded;

      // 4. Broadcast ball IMMEDIATELY after persistence (never blocked by AI)
      try {
        onBallPersisted({
          matchId,
          ball,
          match: updatedMatch.toObject(),
          predictionWindow: {
            ...result.predictionWindow,
            status:
              result.predictionWindow.openOver <= result.predictionWindow.oversPerInnings
                ? 'open'
                : 'closed'
          },
          overJustLocked
        });
      } catch (err) {
        console.error('[simulator] onBallPersisted error:', err?.message || err);
      }

      // 5. Trigger prediction settlement asynchronously (non-blocking)
      if (overSummary) {
        Promise.resolve()
          .then(() => onOverCompleted({ matchId, overSummary: overSummary.toObject() }))
          .catch((err) => console.error('[simulator] onOverCompleted error:', err?.message || err));
      }

      // 6. Trigger G2 AI innings summary asynchronously (non-blocking)
      if (result.inningsEnded && result.finishedInningsSnapshot) {
        Promise.resolve()
          .then(() =>
            onInningsEnded({
              matchId,
              cycleNumber: result.ballData.cycleNumber,
              innings: result.ballData.innings,
              inningsSnapshot: result.finishedInningsSnapshot
            })
          )
          .catch((err) => console.error('[simulator] onInningsEnded error:', err?.message || err));
      }

      return { ball, match: updatedMatch.toObject(), overSummary };
    });
  }

  function start(matchId, intervalMs = env.simulatorIntervalMs) {
    if (timers.has(matchId)) return false;
    const safeInterval = Math.max(500, Math.min(intervalMs, 3000));
    const tick = async () => {
      try {
        await stepBall(matchId);
      } catch (err) {
        console.error(`[simulator:${matchId}] tick error:`, err?.message || err);
      }
    };
    const timer = setInterval(tick, safeInterval);
    if (timer.unref) timer.unref();
    timers.set(matchId, timer);
    Match.updateOne(
      { matchId },
      { $set: { status: 'live', 'simulatorConfig.running': true, 'simulatorConfig.intervalMs': safeInterval } }
    ).catch(() => {});
    return true;
  }

  function pause(matchId) {
    const timer = timers.get(matchId);
    if (timer) {
      clearInterval(timer);
      timers.delete(matchId);
    }
    Match.updateOne({ matchId }, { $set: { status: 'paused', 'simulatorConfig.running': false } }).catch(
      () => {}
    );
    return Boolean(timer);
  }

  function stopAll() {
    for (const timer of timers.values()) {
      clearInterval(timer);
    }
    timers.clear();
  }

  function isRunning(matchId) {
    return timers.has(matchId);
  }

  return { stepBall, start, pause, stopAll, isRunning, ensureDemoMatch: () => ensureDemoMatch(env) };
}
