import React from 'react';
import { Medal, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { UserAvatar } from './CricketAssets.jsx';

export function LeaderboardPanel({ entries = [], loading = false, maxEntries = 10, title = 'Live Leaderboard' }) {
  const { user } = useAuth();

  return (
    <section
      aria-label="Prediction leaderboard"
      className="rounded-xl border border-arena-700 bg-arena-850 p-4 shadow-surface"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-sm font-display font-bold text-ivory flex items-center gap-1.5">
          <Medal className="w-4 h-4 text-gold" aria-hidden="true" />
          {title}
        </h2>
        <span className="text-[11px] font-mono text-slate-400">
          {entries.length} {entries.length === 1 ? 'fan' : 'fans'}
        </span>
      </div>

      {loading ? (
        <div className="space-y-2" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-11 rounded-lg bg-arena-800/70 animate-pulse" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-arena-700 bg-arena-900/50 py-7 px-4 text-center space-y-1.5">
          <Trophy className="w-6 h-6 text-gold/70 mx-auto" aria-hidden="true" />
          <p className="text-xs font-semibold text-slate-200">No scored predictions yet</p>
          <p className="text-[11px] text-slate-400">
            Predict the next over to claim the #1 championship spot.
          </p>
        </div>
      ) : (
        <ol className="space-y-1.5">
          {entries.slice(0, maxEntries).map((entry) => {
            const isMe = user && entry.userId === user.id;
            const rankStyle =
              entry.rank === 1
                ? 'bg-gradient-to-r from-gold/18 to-gold/5 border-gold/45 text-gold-300'
                : entry.rank === 2
                ? 'bg-gradient-to-r from-slate-300/15 to-transparent border-slate-400/35 text-slate-200'
                : entry.rank === 3
                ? 'bg-gradient-to-r from-amber-700/20 to-transparent border-amber-600/40 text-amber-300'
                : 'bg-arena-900/60 border-arena-700/60 text-slate-300';

            const badgeTone =
              entry.rank === 1
                ? 'bg-gold text-arena-950'
                : entry.rank === 2
                ? 'bg-slate-300 text-arena-950'
                : entry.rank === 3
                ? 'bg-amber-600 text-white'
                : 'bg-arena-800 text-slate-400';

            return (
              <li
                key={entry.userId}
                className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 text-xs transition-all duration-300 ${rankStyle} ${
                  isMe ? 'ring-1 ring-brand' : ''
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center font-display font-bold text-[11px] tabular-nums shrink-0 ${badgeTone}`}
                  >
                    {entry.rank}
                  </span>
                  <UserAvatar name={entry.name} size="sm" />
                  <div className="min-w-0">
                    <span className="font-semibold text-ivory truncate block">
                      {entry.name}
                      {isMe ? (
                        <span className="ml-1 text-[10px] font-bold text-brand">(You)</span>
                      ) : null}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {entry.exactHits ?? 0} exact • {entry.adjacentHits ?? 0} adj
                    </span>
                  </div>
                </div>
                <span className="font-display font-bold text-sm tabular-nums text-brand-400 shrink-0">
                  {entry.points} <span className="text-[10px] font-sans font-semibold text-slate-400">pts</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
