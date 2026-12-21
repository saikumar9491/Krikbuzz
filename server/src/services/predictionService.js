import mongoose from 'mongoose';
import { Match } from '../models/Match.js';
import { OverSummary } from '../models/OverSummary.js';
import { Prediction } from '../models/Prediction.js';
import { LeaderboardEntry } from '../models/LeaderboardEntry.js';
import { scorePredictionBucket } from '../engine/bucketUtils.js';
import { conflict, notFound } from '../utils/errors.js';
import { getMatchLeaderboard } from './leaderboardService.js';

/**
 * Accepts a prediction strictly before the target over's first delivery.
 *
 * Concurrency guarantees (eliminates phantom-row & TOCTOU races):
 * 1) Runs inside `matchCoordinator.withMatchLock(matchId)` — mutually exclusive with
 *    `stepBall` and `settleCompletedOver` (in-process mutex + optional Redis distributed lock).
 * 2) When connected to a replica set / MongoDB Atlas, additionally runs inside a
 *    MongoDB multi-document transaction writing to the shared authoritative `Match`
 *    document (`$inc: { predictionRevision: 1 }`) so concurrent nodes cannot bypass locking.
 * 3) Unique compound index `{ matchId, userId, cycleNumber, innings, over }` guarantees
 *    at most one prediction per fan per over even outside locks.
 *
 * NEVER inserts a prediction row before verifying the over is open — eliminates temporary
 * visibility or premature settlement of late predictions.
 */
export async function submitPrediction({
  matchId,
  user,
  innings,
  over,
  bucket,
  coordinator = null
}) {
  const execute = async () => {
    const useTxn = coordinator ? await coordinator.supportsTransactions() : false;

    const runCore = async (session = null) => {
      const opts = session ? { session } : {};
      const match = await Match.findOne({ matchId }, null, opts).lean();
      if (!match) throw notFound(`Match "${matchId}" not found`);

      if (over < 1 || over > match.oversPerInnings) {
        throw conflict(`Over must be between 1 and ${match.oversPerInnings}`, 'INVALID_OVER');
      }

      // Atomically validate AND coordinate against the authoritative Match state document
      const lockedMatch = await Match.findOneAndUpdate(
        {
          matchId,
          cycleNumber: match.cycleNumber,
          $or: [
            { innings: { $lt: innings } },
            { innings, startedOver: { $lt: over } }
          ]
        },
        { $inc: { predictionRevision: 1 } },
        { ...opts, new: true }
      ).lean();

      if (!lockedMatch) {
        throw conflict(
          innings < match.innings
            ? 'Cannot predict an innings that has already finished'
            : `Predictions for innings ${innings}, over ${over} are locked (over has already started)`,
          'PREDICTION_LOCKED'
        );
      }

      const payload = {
        matchId,
        userId: user.id,
        userName: user.name,
        cycleNumber: lockedMatch.cycleNumber,
        innings,
        over,
        bucket,
        status: 'pending'
      };

      const created = session
        ? (await Prediction.create([payload], { session }))[0]
        : await Prediction.create(payload);

      const obj = created.toObject();
      return {
        id: String(obj._id),
        matchId: obj.matchId,
        userId: String(obj.userId),
        userName: obj.userName,
        cycleNumber: obj.cycleNumber,
        innings: obj.innings,
        over: obj.over,
        bucket: obj.bucket,
        status: obj.status,
        pointsAwarded: obj.pointsAwarded,
        createdAt: obj.createdAt
      };
    };

    try {
      if (useTxn) {
        const session = await mongoose.startSession();
        try {
          let result;
          await session.withTransaction(async () => {
            result = await runCore(session);
          });
          return result;
        } finally {
          await session.endSession();
        }
      }

      return await runCore(null);
    } catch (err) {
      if (err?.code === 11000) {
        throw conflict(
          `You have already submitted a prediction for innings ${innings}, over ${over}`,
          'DUPLICATE_PREDICTION'
        );
      }
      throw err;
    }
  };

  if (coordinator) {
    return coordinator.withMatchLock(matchId, execute);
  }
  return execute();
}

export async function getUserPredictions(matchId, userId, limit = 30) {
  const docs = await Prediction.find({ matchId, userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return docs.map((d) => ({
    id: String(d._id),
    matchId: d.matchId,
    cycleNumber: d.cycleNumber,
    innings: d.innings,
    over: d.over,
    bucket: d.bucket,
    status: d.status,
    actualRuns: d.actualRuns,
    actualBucket: d.actualBucket,
    pointsAwarded: d.pointsAwarded,
    settledAt: d.settledAt,
    createdAt: d.createdAt
  }));
}

/**
 * Idempotently settles all pending predictions for an over inside the same
 * match coordinator lock so settlement never races with prediction inserts.
 * - Atomic `settled: false -> true` flip on OverSummary guarantees double-scoring is impossible.
 * - Incomplete-over policy: if an innings ends with legalBalls < 6, pending predictions
 *   are marked `status: 'void'` (`0` points, excluded from leaderboard).
 */
export async function settleCompletedOver({
  matchId,
  cycleNumber,
  innings,
  over,
  runs,
  bucket,
  legalBalls = 6,
  coordinator = null
}) {
  const execute = async () => {
    const claimed = await OverSummary.findOneAndUpdate(
      { matchId, cycleNumber, innings, over, settled: false },
      { $set: { settled: true, settledAt: new Date() } },
      { new: true }
    );

    if (!claimed) {
      return { alreadySettled: true, settledCount: 0, voided: false, results: [], leaderboard: null };
    }

    const pendingPredictions = await Prediction.find({
      matchId,
      cycleNumber,
      innings,
      over,
      status: 'pending'
    });

    if (pendingPredictions.length === 0) {
      return {
        alreadySettled: false,
        settledCount: 0,
        voided: legalBalls < 6,
        results: [],
        leaderboard: null
      };
    }

    const now = new Date();
    const isIncompleteOver = legalBalls < 6;
    const results = [];

    if (isIncompleteOver) {
      for (const pred of pendingPredictions) {
        const updated = await Prediction.findOneAndUpdate(
          { _id: pred._id, status: 'pending' },
          {
            $set: {
              status: 'void',
              actualRuns: runs,
              actualBucket: bucket,
              pointsAwarded: 0,
              settledAt: now
            }
          },
          { new: true }
        );
        if (!updated) continue;
        results.push({
          userId: String(pred.userId),
          userName: pred.userName,
          predictedBucket: pred.bucket,
          actualRuns: runs,
          actualBucket: bucket,
          status: 'void',
          pointsAwarded: 0
        });
      }

      const leaderboard = await getMatchLeaderboard(matchId);
      return {
        alreadySettled: false,
        settledCount: results.length,
        voided: true,
        results,
        leaderboard
      };
    }

    for (const pred of pendingPredictions) {
      const points = scorePredictionBucket(pred.bucket, bucket);
      const exactInc = points === 10 ? 1 : 0;
      const adjacentInc = points === 3 ? 1 : 0;

      const updatedPred = await Prediction.findOneAndUpdate(
        { _id: pred._id, status: 'pending' },
        {
          $set: {
            status: 'scored',
            actualRuns: runs,
            actualBucket: bucket,
            pointsAwarded: points,
            settledAt: now
          }
        },
        { new: true }
      );

      if (!updatedPred) continue;

      await LeaderboardEntry.findOneAndUpdate(
        { matchId, userId: pred.userId },
        {
          $set: { userName: pred.userName },
          $inc: {
            points,
            exactHits: exactInc,
            adjacentHits: adjacentInc,
            totalScored: 1
          }
        },
        { upsert: true, new: true }
      );

      results.push({
        userId: String(pred.userId),
        userName: pred.userName,
        predictedBucket: pred.bucket,
        actualRuns: runs,
        actualBucket: bucket,
        status: 'scored',
        pointsAwarded: points
      });
    }

    const leaderboard = await getMatchLeaderboard(matchId);
    return {
      alreadySettled: false,
      settledCount: results.length,
      voided: false,
      results,
      leaderboard
    };
  };

  if (coordinator) {
    return coordinator.withMatchLock(matchId, execute);
  }
  return execute();
}
