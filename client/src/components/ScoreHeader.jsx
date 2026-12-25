import React, { useEffect, useRef, useState } from 'react';
import { Award, ChevronDown, ChevronUp, MapPin, TrendingUp, Zap } from 'lucide-react';
import { getTeamMeta, outcomeBadgeStyle, parseTeams } from '../utils/format.js';
import { PlayerPortrait, StadiumBackdrop, TeamFlag } from './CricketAssets.jsx';

export function ScoreHeader({ match, lastSeq, wsStatus, replayedCount = 0 }) {
  const [showTech, setShowTech] = useState(false);
  const [scoreFlash, setScoreFlash] = useState(false);
  const prevScoreRef = useRef(null);

  const sc = match?.scorecard || {};
  const scoreKey = `${sc.runs ?? 0}/${sc.wickets ?? 0}`;

  useEffect(() => {
    if (prevScoreRef.current !== null && prevScoreRef.current !== scoreKey) {
      setScoreFlash(true);
      const t = setTimeout(() => setScoreFlash(false), 540);
      return () => clearTimeout(t);
    }
    prevScoreRef.current = scoreKey;
    return undefined;
  }, [scoreKey]);

  if (!match) return null;

  const thisOver = Array.isArray(sc.thisOver) ? sc.thisOver : [];
  const [teamA, teamB] = parseTeams(match.title);
  const battingTeam = sc.battingTeam || teamA;
  const bowlingTeam =
    String(battingTeam).toLowerCase() === String(teamA).toLowerCase() ? teamB : teamA;
  const battingMeta = getTeamMeta(battingTeam);
  const bowlingMeta = getTeamMeta(bowlingTeam);

  const inn1 = match.inningsData?.find((i) => i.innings === 1);
  const activeInn = match.inningsData?.find((i) => i.innings === match.innings);
  const strikerStats = activeInn?.batters?.find((b) => b.name === sc.striker);
  const nonStrikerStats = activeInn?.batters?.find((b) => b.name === sc.nonStriker);
  const bowlerStats = activeInn?.bowlers?.find((bw) => bw.name === sc.currentBowler);
  const runsNeeded = sc.target ? Math.max(0, sc.target - (sc.runs ?? 0)) : null;

  return (
    <section
      aria-label="Live match scoreboard"
      className="rounded-2xl border border-arena-700 bg-arena-850 shadow-broadcast overflow-hidden"
    >
      {/* Compact match information bar above scoreboard */}
      <div className="px-4 sm:px-6 py-2.5 bg-arena-900/90 border-b border-arena-700/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          <h1 className="font-display font-bold text-ivory text-xs sm:text-sm tracking-tight">
            {match.title}
          </h1>
          <span className="text-arena-600" aria-hidden="true">•</span>
          <span className="text-slate-600 font-medium">{match.format || 'T20'}</span>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">•</span>
          <span className="inline-flex items-center gap-1 text-slate-600">
            <MapPin className="w-3 h-3 text-slate-400" aria-hidden="true" />
            {match.venue}
          </span>
          {match.isSimulated !== false ? (
            <span
              className="px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-800 text-[10px] font-bold uppercase tracking-wider"
              title="Automated T20 cricket match simulation backed by persistent database state"
            >
              Simulated
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setShowTech((s) => !s)}
          aria-expanded={showTech}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 transition"
        >
          <span>Technical Details</span>
          {showTech ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Expandable Technical Details Drawer (always keeps cycle/seq tucked away cleanly) */}
      <div
        className={`px-4 sm:px-6 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] font-mono tabular-nums text-slate-600 ${
          showTech ? 'flex' : 'hidden'
        }`}
      >
        <span>Match ID: <strong className="text-slate-900">{match.matchId}</strong></span>
        <span>Cycle #{match.cycleNumber || 1}</span>
        <span>Seq #{lastSeq ?? match.lastSeq ?? 0}</span>
        {wsStatus ? <span>Stream: <strong className="text-brand">{wsStatus}</strong></span> : null}
        {replayedCount > 0 ? <span>Replayed: <strong className="text-boundary">{replayedCount}</strong></span> : null}
      </div>

      {/* Main Broadcast Scoreboard Stage */}
      <div className="relative overflow-hidden">
        <StadiumBackdrop variant="scoreboard" />

        <div className="relative px-4 sm:px-6 py-5 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left: Flags + Batting Team Headline Score */}
          <div className="lg:col-span-7 space-y-4" aria-live="polite" aria-atomic="true">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-brand animate-pulse" aria-hidden="true" />
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand">
                  Innings {match.innings} • Live
                </span>
              </div>
              {match.innings === 2 && inn1 ? (
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  1st Inn: <strong className="text-slate-900">{inn1.battingTeam} {inn1.runs}/{inn1.wickets}</strong> ({inn1.overs} ov)
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-5">
              <div className="flex items-center gap-3">
                <TeamFlag teamName={battingTeam} size="xl" />
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-display font-bold text-lg sm:text-xl text-slate-900 tracking-tight">
                      {battingMeta.code}
                    </span>
                    <span className="text-xs text-slate-500 hidden sm:inline">
                      {battingTeam}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span
                      className={`font-display text-4xl sm:text-6xl font-bold tabular-nums tracking-tight leading-none text-slate-900 inline-block ${
                        scoreFlash ? 'animate-score-pop' : ''
                      }`}
                    >
                      {sc.runs ?? 0}/{sc.wickets ?? 0}
                    </span>
                    <span className="font-display text-lg sm:text-2xl font-semibold tabular-nums text-slate-500">
                      ({sc.overs ?? '0.0'} ov)
                    </span>
                  </div>
                </div>
              </div>

              <div className="hidden xl:flex items-center gap-2 pl-4 border-l border-slate-200">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">vs</span>
                <TeamFlag teamName={bowlingTeam} size="md" />
                <span className="font-display text-sm font-semibold text-slate-700">
                  {bowlingMeta.code}
                </span>
              </div>
            </div>

            {/* Key Broadcast Metric Chips */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 font-mono tabular-nums text-slate-700">
                <TrendingUp className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                CRR <strong className="text-slate-900">{Number(sc.runRate ?? 0).toFixed(2)}</strong>
              </span>

              {sc.target ? (
                <>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 font-mono tabular-nums text-blue-700 font-semibold">
                    Target {sc.target}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 font-mono tabular-nums text-emerald-800 font-semibold">
                    Need {runsNeeded} • RRR {sc.requiredRunRate ?? '—'}
                  </span>
                </>
              ) : (
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 font-mono tabular-nums text-slate-600">
                  Extras <strong className="text-slate-900">{sc.extras?.total ?? 0}</strong>
                </span>
              )}

              {match.lastResult ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-medium">
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{match.lastResult}</span>
                </span>
              ) : null}
            </div>
          </div>

          {/* Right: Active Batters, Bowler & This Over Strip */}
          <div className="lg:col-span-5 lg:border-l lg:border-slate-200 lg:pl-6 space-y-3.5">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
              {/* Batters */}
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1.5">
                <span>At the Crease</span>
                <span className="font-mono">R (B) • SR</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 truncate flex items-center gap-2">
                    <PlayerPortrait name={sc.striker} team={battingTeam} size="sm" />
                    <span className="truncate">
                      {sc.striker || '—'}
                      <span className="text-brand font-bold"> *</span>
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-600 shrink-0">
                    <strong className="text-slate-900">{strikerStats?.runs ?? 0}</strong> ({strikerStats?.balls ?? 0})
                    <span className="text-slate-400 ml-2 hidden sm:inline">
                      {Number(strikerStats?.strikeRate ?? 0).toFixed(0)}
                    </span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-700 truncate flex items-center gap-2">
                    <PlayerPortrait name={sc.nonStriker} team={battingTeam} size="sm" />
                    <span className="truncate">{sc.nonStriker || '—'}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 shrink-0">
                    <strong className="text-slate-800">{nonStrikerStats?.runs ?? 0}</strong> ({nonStrikerStats?.balls ?? 0})
                    <span className="text-slate-400 ml-2 hidden sm:inline">
                      {Number(nonStrikerStats?.strikeRate ?? 0).toFixed(0)}
                    </span>
                  </span>
                </div>
              </div>

              {/* Bowler */}
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-2 text-slate-700 truncate">
                  <PlayerPortrait name={sc.currentBowler} team={bowlingTeam} size="sm" />
                  <span className="font-semibold text-slate-900 truncate">{sc.currentBowler || '—'}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-700 shrink-0">
                  {bowlerStats
                    ? `${bowlerStats.overs}-${bowlerStats.runsConceded}-${bowlerStats.wickets}`
                    : '—'}
                  {bowlerStats ? (
                    <span className="text-slate-400 ml-2 hidden sm:inline">
                      ECO {Number(bowlerStats.economy ?? 0).toFixed(2)}
                    </span>
                  ) : null}
                </span>
              </div>
            </div>

            {/* Recent Deliveries / This Over */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 mr-0.5">
                This Over
              </span>
              {thisOver.length === 0 ? (
                <span className="text-xs text-slate-500 italic">New over starting…</span>
              ) : (
                thisOver.map((item, idx) => (
                  <span
                    key={`${idx}-${item}`}
                    className={`min-w-[28px] h-7 px-1.5 inline-flex items-center justify-center rounded-md border font-mono text-[11px] tabular-nums ${outcomeBadgeStyle(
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
    </section>
  );
}
