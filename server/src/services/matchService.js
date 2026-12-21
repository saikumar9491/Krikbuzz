import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { OverSummary } from '../models/OverSummary.js';
import { computePredictionWindow } from '../engine/scoringEngine.js';
import { notFound } from '../utils/errors.js';

export async function listMatches() {
  const matches = await Match.find({})
    .select(
      'matchId title venue format isSimulated status oversPerInnings cycleNumber innings startedOver currentOver legalBallsInOver target lastSeq scorecard lastResult updatedAt'
    )
    .sort({ matchId: 1 })
    .lean();

  return matches.map((m) => ({
    ...m,
    predictionWindow: computePredictionWindow(m)
  }));
}

export async function getMatchDetail(matchId) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) throw notFound(`Match "${matchId}" not found`);

  const [recentBalls, recentOvers] = await Promise.all([
    Ball.find({ matchId }).sort({ seq: -1 }).limit(30).lean(),
    OverSummary.find({ matchId, cycleNumber: match.cycleNumber })
      .sort({ innings: -1, over: -1 })
      .limit(12)
      .lean()
  ]);

  return {
    ...match,
    predictionWindow: computePredictionWindow(match),
    recentBalls: recentBalls.reverse(),
    recentOvers: recentOvers.reverse()
  };
}

export async function getBallsSince(matchId, since = 0, limit = 500) {
  const matchExists = await Match.exists({ matchId });
  if (!matchExists) throw notFound(`Match "${matchId}" not found`);

  const safeSince = Number.isFinite(since) && since > 0 ? Math.floor(since) : 0;
  const safeLimit = Math.min(Math.max(Number.parseInt(limit, 10) || 500, 1), 2000);

  const balls = await Ball.find({
    matchId,
    seq: { $gt: safeSince }
  })
    .sort({ seq: 1 })
    .limit(safeLimit)
    .lean();

  return balls;
}
