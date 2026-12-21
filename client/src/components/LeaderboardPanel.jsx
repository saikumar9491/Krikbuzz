import React from 'react';
import { Medal } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function LeaderboardPanel({ entries = [], loading = false }) {
  const { user } = useAuth();

  return (
    <section
      aria-label="Prediction leaderboard"
      className="rounded-2xl border border-pitch-800 bg-pitch-900 p-4"
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
          <Medal className="w-4 h-4 text-boundary-400" aria-hidden="true" />
          Live Leaderboard
        </h2>
        <span className="text-[10px] uppercase tracking-wider text-slate-400">
          {entries.length} {entries.length === 1 ? 'fan' : 'fans'}
        </span>
      </div>

      {loading ? (
        <div className="space-y-2" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-9 rounded-lg bg-pitch-800 animate-pulse" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <p className="text-xs text-slate-400 py-4 text-center">
          No scored predictions yet. Predict the next over to claim #1!
        </p>
      ) : (
        <ol className="space-y-1.5">
          {entries.slice(0, 10).map((entry) => {
            const isMe = user && entry.userId === user.id;
            return (
              <li
                key={entry.userId}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                  isMe
                    ? 'border-turf-500/40 bg-turf-500/10'
                    : 'border-pitch-800 bg-pitch-950/60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-full inline-flex items-center justify-center font-mono text-[11px] font-bold shrink-0 ${
                      entry.rank === 1
                        ? 'bg-boundary-500/20 text-boundary-400'
                        : entry.rank === 2
                        ? 'bg-slate-400/20 text-slate-200'
                        : entry.rank === 3
                        ? 'bg-orange-500/20 text-orange-300'
                        : 'bg-pitch-800 text-slate-400'
                    }`}
                  >
                    {entry.rank}
                  </span>
                  <span className="font-medium text-slate-100 truncate">
                    {entry.name}
                    {isMe ? ' (you)' : ''}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                  <span className="text-[10px] text-slate-400" title="Exact / Adjacent hits">
                    {entry.exactHits}E/{entry.adjacentHits}A
                  </span>
                  <span className="font-bold text-turf-400">{entry.points} pts</span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
