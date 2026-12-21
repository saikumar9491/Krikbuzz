import React from 'react';
import { Award, TrendingUp } from 'lucide-react';
import { getTeamBadge, outcomeBadgeStyle } from '../utils/format.js';

export function ScoreHeader({ match, lastSeq }) {
  if (!match) return null;
  const sc = match.scorecard || {};
  const thisOver = Array.isArray(sc.thisOver) ? sc.thisOver : [];
  const teamBadge = getTeamBadge(sc.battingTeam);
  const inn1 = match.inningsData?.find((i) => i.innings === 1);
  const activeInn = match.inningsData?.find((i) => i.innings === match.innings);
  const strikerStats = activeInn?.batters?.find((b) => b.name === sc.striker);
  const nonStrikerStats = activeInn?.batters?.find((b) => b.name === sc.nonStriker);
  const bowlerStats = activeInn?.bowlers?.find((bw) => bw.name === sc.currentBowler);

  return (
    <section
      aria-label="Live match scoreboard"
      className="rounded-xl bg-white border border-slate-200 shadow-card overflow-hidden"
    >
      {/* Top match meta bar */}
      <div className="px-4 sm:px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <h1 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
            {match.title}
          </h1>
          <span className="text-xs text-slate-400">•</span>
          <span className="text-xs text-slate-600">
            {match.format || 'T20'} • Innings {match.innings} • {match.venue}
          </span>
          {match.isSimulated !== false ? (
            <span
              className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-brand-700 text-[10px] font-bold uppercase tracking-wider"
              title="Live automated T20 match simulation"
            >
              Simulated
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500">
          <span>Cycle #{match.cycleNumber || 1}</span>
          <span>•</span>
          <span>Seq #{lastSeq ?? match.lastSeq ?? 0}</span>
        </div>
      </div>

      {/* Main score + inline crease table */}
      <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        {/* Left: Team badge & headline score */}
        <div className="lg:col-span-6" aria-live="polite" aria-atomic="true">
          <div className="flex items-center gap-3">
            <span
              className={`w-10 h-10 rounded-full inline-flex items-center justify-center font-extrabold text-xs tracking-wider ring-4 shrink-0 ${teamBadge.bg} ${teamBadge.ring}`}
              aria-hidden="true"
            >
              {teamBadge.code}
            </span>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-widest text-slate-500">
                  {sc.battingTeam || 'Batting Team'}
                </span>
                {match.innings === 2 && inn1 ? (
                  <span className="text-xs font-mono text-slate-500">
                    ({inn1.battingTeam} {inn1.runs}/{inn1.wickets})
                  </span>
                ) : null}
              </div>
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-4xl sm:text-5xl font-extrabold font-mono tabular-nums text-slate-900 tracking-tight leading-none">
                  {sc.runs ?? 0}/{sc.wickets ?? 0}
                </span>
                <span className="text-lg sm:text-xl font-mono tabular-nums text-slate-500 font-semibold">
                  ({sc.overs ?? '0.0'} ov)
                </span>
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <TrendingUp className="w-3.5 h-3.5 text-brand-500" aria-hidden="true" />
              CRR: <strong className="text-slate-900">{Number(sc.runRate ?? 0).toFixed(2)}</strong>
            </span>
            {sc.target ? (
              <span className="font-semibold text-brand-700 font-mono tabular-nums">
                Target {sc.target} • Need {Math.max(0, sc.target - (sc.runs ?? 0))} (RRR {sc.requiredRunRate ?? '—'})
              </span>
            ) : (
              <span>Extras: <strong className="font-mono text-slate-900">{sc.extras?.total ?? 0}</strong></span>
            )}
            {match.lastResult ? (
              <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                Prev: {match.lastResult}
              </span>
            ) : null}
          </div>
        </div>

        {/* Right: Crisp mini crease table */}
        <div className="lg:col-span-6 lg:border-l lg:border-slate-200 lg:pl-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 pb-1 border-b border-slate-100">
                <span>Batter</span>
                <span className="font-mono">R (B)</span>
              </div>
              <div className="divide-y divide-slate-100">
                <div className="flex items-center justify-between py-1.5 gap-2">
                  <span className="font-semibold text-slate-900 truncate">
                    {sc.striker || '—'} <span className="text-brand-500">*</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-700 shrink-0">
                    <strong className="text-slate-900">{strikerStats?.runs ?? 0}</strong> ({strikerStats?.balls ?? 0})
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 gap-2">
                  <span className="text-slate-700 truncate">{sc.nonStriker || '—'}</span>
                  <span className="font-mono tabular-nums text-slate-600 shrink-0">
                    <strong className="text-slate-800">{nonStrikerStats?.runs ?? 0}</strong> ({nonStrikerStats?.balls ?? 0})
                  </span>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 pb-1 border-b border-slate-100">
                <span>Bowler</span>
                <span className="font-mono">O-R-W</span>
              </div>
              <div className="flex items-center justify-between py-1.5 gap-2">
                <span className="font-semibold text-slate-900 truncate">{sc.currentBowler || '—'}</span>
                <span className="font-mono tabular-nums text-slate-700 shrink-0">
                  {bowlerStats
                    ? `${bowlerStats.overs}-${bowlerStats.runsConceded}-${bowlerStats.wickets}`
                    : '—'}
                </span>
              </div>
              <div className="pt-1.5 flex items-center gap-1 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                  This Over
                </span>
                {thisOver.length === 0 ? (
                  <span className="text-[11px] text-slate-400 italic">New over</span>
                ) : (
                  thisOver.map((item, idx) => (
                    <span
                      key={`${idx}-${item}`}
                      className={`min-w-[24px] h-5 px-1 inline-flex items-center justify-center rounded border font-mono text-[10px] tabular-nums ${outcomeBadgeStyle(
                        item
                      )}`}
                    >
                      {item}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
