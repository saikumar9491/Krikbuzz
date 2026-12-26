import React from 'react';
import { Award, Medal } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { MediaImage, UserAvatar } from './CricketAssets.jsx';

export function LeaderboardPanel({
  entries = [],
  loading = false,
  maxEntries = 10,
  title = 'Live Leaderboard',
  showPodium = false
}) {
  const { user } = useAuth();
  const topThree = entries.slice(0, 3);
  const podiumOrder =
    topThree.length === 3 ? [topThree[1], topThree[0], topThree[2]] : [];

  return (
    <section
      aria-label="Prediction leaderboard"
      className="rounded-xl border border-[#DCE4F2] bg-white shadow-surface overflow-hidden"
    >
      <div
        className="px-4 py-3 text-white flex items-center justify-between gap-2"
        style={{ background: 'linear-gradient(135deg, #FF9800, #F4511E)' }}
      >
        <div className="flex items-center gap-2">
          <MediaImage
            src="/images/trophies/cricket-trophy.webp"
            alt="Cricket Championship Trophy"
            width={800}
            height={600}
            className="w-8 h-6 rounded-md object-cover border border-white/40 shrink-0"
          />
          <h2 className="text-sm font-display font-bold text-white flex items-center gap-1.5">
            <Medal className="w-4 h-4 text-white" aria-hidden="true" />
            {title}
          </h2>
        </div>
        <span className="text-[11px] font-mono text-white/90">
          {entries.length} {entries.length === 1 ? 'fan' : 'fans'}
        </span>
      </div>

      <div className="p-4">

      {loading ? (
        <div className="space-y-2" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-11 rounded-lg bg-arena-800/70 animate-pulse" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-arena-700 bg-arena-900/50 py-6 px-4 text-center space-y-2">
          <MediaImage
            src="/images/illustrations/empty-predictions.svg"
            alt="No predictions scored yet"
            width={120}
            height={96}
            className="w-24 h-20 mx-auto rounded-lg"
          />
          <p className="text-xs font-semibold text-slate-800">No scored predictions yet</p>
          <p className="text-[11px] text-slate-500">
            Predict the next over to claim the #1 championship spot.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Top-3 Championship Podium when >= 3 predictors */}
          {showPodium && podiumOrder.length === 3 ? (
            <div className="grid grid-cols-3 gap-2 items-end pt-2 pb-1">
              {podiumOrder.map((entry) => {
                const isFirst = entry.rank === 1;
                const isSecond = entry.rank === 2;
                const cardHeight = isFirst ? 'py-3.5' : isSecond ? 'py-2.5' : 'py-2';
                const ringTone = isFirst
                  ? 'border-amber-400 bg-gradient-to-b from-amber-50 to-white'
                  : isSecond
                  ? 'border-slate-300 bg-gradient-to-b from-slate-100 to-white'
                  : 'border-orange-300 bg-gradient-to-b from-orange-50 to-white';
                return (
                  <div
                    key={entry.userId}
                    className={`rounded-xl border px-2 text-center flex flex-col items-center gap-1.5 ${cardHeight} ${ringTone}`}
                  >
                    <span
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                        isFirst
                          ? 'bg-amber-500 text-white'
                          : isSecond
                          ? 'bg-slate-600 text-white'
                          : 'bg-orange-600 text-white'
                      }`}
                    >
                      <Award className="w-2.5 h-2.5" aria-hidden="true" />#{entry.rank}
                    </span>
                    <UserAvatar name={entry.name} size={isFirst ? 'md' : 'sm'} />
                    <span className="text-[11px] font-semibold text-[#111D48] truncate max-w-full">
                      {entry.name}
                    </span>
                    <span className="font-display font-bold text-xs tabular-nums text-[#007BFF]">
                      {entry.points} pts
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}

          <ol className="space-y-1.5">
            {entries.slice(0, maxEntries).map((entry) => {
              const isMe = user && entry.userId === user.id;
              const rankStyle =
                entry.rank === 1
                  ? 'bg-amber-50/80 border-amber-300 text-amber-900'
                  : entry.rank === 2
                  ? 'bg-slate-100/80 border-slate-300 text-slate-800'
                  : entry.rank === 3
                  ? 'bg-orange-50/70 border-orange-200 text-orange-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700';

              const badgeTone =
                entry.rank === 1
                  ? 'bg-amber-500 text-white'
                  : entry.rank === 2
                  ? 'bg-slate-600 text-white'
                  : entry.rank === 3
                  ? 'bg-orange-600 text-white'
                  : 'bg-slate-200 text-slate-700';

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
                    {entry.points}{' '}
                    <span className="text-[10px] font-sans font-semibold text-slate-400">pts</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
      </div>
    </section>
  );
}
