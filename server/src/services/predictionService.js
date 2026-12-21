import { Match } from '../models/Match.js';
import { OverSummary } from '../models/OverSummary.js';
import { Prediction } from '../models/Prediction.js';
import { LeaderboardEntry } from '../models/LeaderboardEntry.js';
import { scorePredictionBucket } from '../engine/bucketUtils.js';
import { conflict, notFound } from '../utils/errors.js';
import { getMatchLeaderboard } from './leaderboardService.js';

/**
 * Places a prediction for a future (unstarted) over.
 * Enforces:
 * 1) Over must not have started yet (locked on first delivery of that over).
 * 2) Exactly one prediction per fan per (matchId, cycleNumber, innings, over)
 *    via MongoDB unique compound index (atomic race-condition protection).
 */
export async function submitPrediction({ matchId, user, innings, over, bucket }) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) throw notFound(`Match "${matchId}" not found`);

  if (over < 1 || over > match.oversPerInnings) {
    throw conflict(
      `Over must be between 1 and ${match.oversPerInnings}`,
      'INVALID_OVER'
    );
  }

  // Lock checks against live match progression
  if (innings < match.innings) {
    throw conflict('Cannot predict an innings that has already finished', 'PREDICTION_LOCKED');
  }
  if (innings === match.innings && over <= match.startedOver) {
    throw conflict(
      `Predictions for innings ${innings}, over ${over} are locked (over has already started)`,
      'PREDICTION_LOCKED'
    );
  }

  try {
    const doc = await Prediction.create({
      matchId,
      userId: user.id,
      userName: user.name,
      cycleNumber: match.cycleNumber,
      innings,
      over,
      bucket,
      status: 'pending'
    });

    // Post-insert linearizability check: closes the tiny TOCTOU window where the
    // simulator commits the first delivery of `over` between Match.findOne and Prediction.create.
    const stillOpen = await Match.exists({
      matchId,
      cycleNumber: match.cycleNumber,
      $or: [
        { innings: { $lt: innings } },
        { innings, startedOver: { $lt: over } }
      ]
    });
    if (!stillOpen) {
      await Prediction.deleteOne({ _id: doc._id }).catch(() => {});
      throw conflict(
        `Predictions for innings ${innings}, over ${over} just locked (over started)`,
        'PREDICTION_LOCKED'
      );
    }

    const obj = doc.toObject();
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
  } catch (err) {
    if (err?.code === 11000) {
      throw conflict(
        `You have already submitted a prediction for innings ${innings}, over ${over}`,
        'DUPLICATE_PREDICTION'
      );
    }
    throw err;
  }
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
 * Idempotently settles all pending predictions for an over.
 * - Atomic `settled: false -> true` flip on OverSummary guarantees double-scoring is impossible.
 * - Policy for incomplete overs (innings ended via all-out or chase with legalBalls < 6):
 *   pending predictions for that over are VOIDED (`status: 'void'`, `0` points, excluded from leaderboard).
 */
export async function settleCompletedOver({
  matchId,
  cycleNumber,
  innings,
  over,
  runs,
  bucket,
  legalBalls = 6
}) {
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

    // Atomic transition from pending -> scored prevents double crediting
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
}
