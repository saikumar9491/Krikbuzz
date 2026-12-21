import { Prediction } from '../models/Prediction.js';

/**
 * Calculates leaderboard rankings directly from persisted scored predictions
 * so rankings can never drift from actual settled outcomes.
 * Deterministic tie-breaking: points DESC, exactHits DESC, adjacentHits DESC,
 * totalScored ASC, name ASC, userId ASC.
 */
export async function getMatchLeaderboard(matchId, limit = 50) {
  const aggregated = await Prediction.aggregate([
    {
      $match: {
        matchId,
        status: 'scored'
      }
    },
    {
      $group: {
        _id: '$userId',
        name: { $last: '$userName' },
        points: { $sum: '$pointsAwarded' },
        exactHits: {
          $sum: { $cond: [{ $eq: ['$pointsAwarded', 10] }, 1, 0] }
        },
        adjacentHits: {
          $sum: { $cond: [{ $eq: ['$pointsAwarded', 3] }, 1, 0] }
        },
        totalScored: { $sum: 1 }
      }
    },
    {
      $sort: {
        points: -1,
        exactHits: -1,
        adjacentHits: -1,
        totalScored: 1,
        name: 1,
        _id: 1
      }
    },
    { $limit: limit }
  ]);

  return aggregated.map((entry, idx) => ({
    rank: idx + 1,
    userId: String(entry._id),
    name: entry.name,
    points: entry.points,
    exactHits: entry.exactHits,
    adjacentHits: entry.adjacentHits,
    totalScored: entry.totalScored
  }));
}
