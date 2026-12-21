import React from 'react';
import { Medal } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function LeaderboardPanel({ entries = [], loading = false, bare = false }) {
  const { user } = useAuth();

  return (
    <section
      aria-label="Prediction leaderboard"
      className={bare ? 'p-4' : 'rounded-xl border border-slate-200 bg-white shadow-card p-4'}
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <Medal className="w-4 h-4 text-amber-500" aria-hidden="true" />
          Live Leaderboard
        </h2>
        <span className="text-[11px] text-slate-500">
          {entries.length} {entries.length === 1 ? 'fan' : 'fans'}
        </span>
      </div>

      {loading ? (
        <div className="space-y-2" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-9 rounded-lg bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <p className="text-xs text-slate-500 py-6 text-center">
          No scored predictions yet. Predict the next over to claim #1!
        </p>
      ) : (
        <ol className="divide-y divide-slate-100">
          {entries.slice(0, 10).map((entry) => {
            const isMe = user && entry.userId === user.id;
            return (
              <li
                key={entry.userId}
                className={`flex items-center justify-between gap-2 px-2 py-2.5 text-xs ${
                  isMe ? 'bg-emerald-50/70 rounded-lg' : ''
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center font-mono text-[11px] font-bold shrink-0 ${
                      entry.rank === 1
                        ? 'bg-amber-100 text-amber-800'
                        : entry.rank === 2
                        ? 'bg-slate-200 text-slate-700'
                        : entry.rank === 3
                        ? 'bg-orange-100 text-orange-800'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {entry.rank}
                  </span>
                  <span className="font-semibold text-slate-900 truncate">
                    {entry.name}
                    {isMe ? ' (you)' : ''}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                  <span className="text-[10px] text-slate-500" title="Exact / Adjacent hits">
                    {entry.exactHits}E/{entry.adjacentHits}A
                  </span>
                  <span className="font-bold text-brand-700">{entry.points} pts</span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
