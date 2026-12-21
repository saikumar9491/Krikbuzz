import React from 'react';
import { Award, Target, TrendingUp } from 'lucide-react';
import { outcomeBadgeStyle } from '../utils/format.js';

export function ScoreHeader({ match, lastSeq }) {
  if (!match) return null;
  const sc = match.scorecard || {};
  const thisOver = Array.isArray(sc.thisOver) ? sc.thisOver : [];

  return (
    <section
      aria-label="Live match scoreboard"
      className="rounded-2xl border border-pitch-800 bg-gradient-to-br from-pitch-900 via-pitch-900 to-pitch-850 p-4 sm:p-5 shadow-xl shadow-black/30"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">
              {match.title}
            </h1>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-pitch-800 border border-pitch-700 text-slate-300">
              {match.format || 'T20'} • Innings {match.innings}
            </span>
            {match.isSimulated !== false ? (
              <span
                className="px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-sky-500/15 border border-sky-500/35 text-sky-300"
                title="Live automated T20 match simulation"
              >
                Simulated
              </span>
            ) : null}
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            {match.venue} • Cycle #{match.cycleNumber || 1} • Seq{' '}
            <span className="font-mono text-slate-300 tabular-nums">#{lastSeq ?? match.lastSeq ?? 0}</span>
          </p>
        </div>
        {match.lastResult ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-boundary-500/15 border border-boundary-500/30 text-boundary-400 text-[11px] font-semibold">
            <Award className="w-3.5 h-3.5" aria-hidden="true" />
            Last: {match.lastResult}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
        <div className="sm:col-span-7" aria-live="polite" aria-atomic="true">
          <p className="text-xs font-semibold uppercase tracking-widest text-turf-400 mb-1">
            {sc.battingTeam || 'Batting Team'}
          </p>
          <div className="flex items-baseline gap-3 flex-wrap">
            <span className="text-4xl sm:text-5xl font-extrabold font-mono tabular-nums text-white tracking-tight">
              {sc.runs ?? 0}/{sc.wickets ?? 0}
            </span>
            <span className="text-lg sm:text-xl font-mono tabular-nums text-slate-300">
              ({sc.overs ?? '0.0'} ov)
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <TrendingUp className="w-3.5 h-3.5 text-turf-400" aria-hidden="true" />
              CRR: <strong className="text-white">{Number(sc.runRate ?? 0).toFixed(2)}</strong>
            </span>
            {sc.target ? (
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-boundary-400">
                <Target className="w-3.5 h-3.5" aria-hidden="true" />
                Target: <strong>{sc.target}</strong> (RRR {sc.requiredRunRate ?? '—'})
              </span>
            ) : null}
            <span className="text-slate-400">
              Extras: <span className="font-mono text-slate-200">{sc.extras?.total ?? 0}</span>
            </span>
          </div>
        </div>

        <div className="sm:col-span-5 flex flex-col gap-2">
          <div className="rounded-xl bg-pitch-950/70 border border-pitch-800 px-3 py-2.5 text-xs space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Striker</span>
              <span className="font-semibold text-white truncate">{sc.striker || '—'} *</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Non-striker</span>
              <span className="text-slate-300 truncate">{sc.nonStriker || '—'}</span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-pitch-800/80">
              <span className="text-slate-400">Bowler</span>
              <span className="font-medium text-turf-400 truncate">{sc.currentBowler || '—'}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
              This over
            </span>
            {thisOver.length === 0 ? (
              <span className="text-xs text-slate-500 italic">New over starting</span>
            ) : (
              thisOver.map((item, idx) => (
                <span
                  key={`${idx}-${item}`}
                  className={`min-w-[26px] h-6 px-1.5 inline-flex items-center justify-center rounded-md border font-mono text-[11px] tabular-nums ${outcomeBadgeStyle(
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
    </section>
  );
}
