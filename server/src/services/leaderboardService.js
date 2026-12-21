import { LeaderboardEntry } from '../models/LeaderboardEntry.js';

export async function getMatchLeaderboard(matchId, limit = 50) {
  const entries = await LeaderboardEntry.find({ matchId })
    .sort({ points: -1, exactHits: -1, adjacentHits: -1, updatedAt: 1 })
    .limit(limit)
    .lean();

  return entries.map((entry, idx) => ({
    rank: idx + 1,
    userId: String(entry.userId),
    name: entry.userName,
    points: entry.points,
    exactHits: entry.exactHits,
    adjacentHits: entry.adjacentHits,
    totalScored: entry.totalScored
  }));
}
