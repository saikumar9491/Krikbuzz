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
          <span className="text-slate-300 font-medium">{match.format || 'T20'}</span>
          <span className="text-arena-600 hidden sm:inline" aria-hidden="true">•</span>
          <span className="inline-flex items-center gap-1 text-slate-400">
            <MapPin className="w-3 h-3 text-slate-500" aria-hidden="true" />
            {match.venue}
          </span>
          {match.isSimulated !== false ? (
            <span
              className="px-2 py-0.5 rounded bg-gold/12 border border-gold/35 text-gold-300 text-[10px] font-bold uppercase tracking-wider"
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
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-ivory transition"
        >
          <span>Technical Details</span>
          {showTech ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Expandable Technical Details Drawer (always keeps cycle/seq tucked away cleanly) */}
      <div
        className={`px-4 sm:px-6 py-2 bg-arena-950/90 border-b border-arena-700/70 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] font-mono tabular-nums text-slate-400 ${
          showTech ? 'flex' : 'hidden'
        }`}
      >
        <span>Match ID: <strong className="text-slate-200">{match.matchId}</strong></span>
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
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-brand/12 border border-brand/35">
                <span className="w-2 h-2 rounded-full bg-brand animate-pulse" aria-hidden="true" />
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-400">
                  Innings {match.innings} • Live
                </span>
              </div>
              {match.innings === 2 && inn1 ? (
                <span className="text-xs font-mono tabular-nums text-slate-300">
                  1st Inn: <strong className="text-ivory">{inn1.battingTeam} {inn1.runs}/{inn1.wickets}</strong> ({inn1.overs} ov)
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-5">
              <div className="flex items-center gap-3">
                <TeamFlag teamName={battingTeam} size="xl" />
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-display font-bold text-lg sm:text-xl text-ivory tracking-tight">
                      {battingMeta.code}
                    </span>
                    <span className="text-xs text-slate-400 hidden sm:inline">
                      {battingTeam}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span
                      className={`font-display text-4xl sm:text-6xl font-bold tabular-nums tracking-tight leading-none text-ivory inline-block ${
                        scoreFlash ? 'animate-score-pop' : ''
                      }`}
                    >
                      {sc.runs ?? 0}/{sc.wickets ?? 0}
                    </span>
                    <span className="font-display text-lg sm:text-2xl font-semibold tabular-nums text-slate-300">
                      ({sc.overs ?? '0.0'} ov)
                    </span>
                  </div>
                </div>
              </div>

              <div className="hidden xl:flex items-center gap-2 pl-4 border-l border-arena-700/80 opacity-85">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">vs</span>
                <TeamFlag teamName={bowlingTeam} size="md" />
                <span className="font-display text-sm font-semibold text-slate-300">
                  {bowlingMeta.code}
                </span>
              </div>
            </div>

            {/* Key Broadcast Metric Chips */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-arena-900/85 border border-arena-700 font-mono tabular-nums text-slate-200">
                <TrendingUp className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                CRR <strong className="text-ivory">{Number(sc.runRate ?? 0).toFixed(2)}</strong>
              </span>

              {sc.target ? (
                <>
                  <span className="px-2.5 py-1 rounded-lg bg-boundary/12 border border-boundary/35 font-mono tabular-nums text-boundary-300 font-semibold">
                    Target {sc.target}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-brand/12 border border-brand/35 font-mono tabular-nums text-brand-400 font-semibold">
                    Need {runsNeeded} • RRR {sc.requiredRunRate ?? '—'}
                  </span>
                </>
              ) : (
                <span className="px-2.5 py-1 rounded-lg bg-arena-900/85 border border-arena-700 font-mono tabular-nums text-slate-300">
                  Extras <strong className="text-ivory">{sc.extras?.total ?? 0}</strong>
                </span>
              )}

              {match.lastResult ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gold/10 border border-gold/30 text-gold-300 font-medium">
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{match.lastResult}</span>
                </span>
              ) : null}
            </div>
          </div>

          {/* Right: Active Batters, Bowler & This Over Strip */}
          <div className="lg:col-span-5 lg:border-l lg:border-arena-700/75 lg:pl-6 space-y-3.5">
            <div className="rounded-xl bg-arena-900/80 border border-arena-700/80 p-3.5 space-y-2.5">
              {/* Batters */}
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-arena-700/70 pb-1.5">
                <span>At the Crease</span>
                <span className="font-mono">R (B) • SR</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ivory truncate flex items-center gap-2">
                    <PlayerPortrait name={sc.striker} team={battingTeam} size="sm" />
                    <span className="truncate">
                      {sc.striker || '—'}
                      <span className="text-brand font-bold"> *</span>
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-300 shrink-0">
                    <strong className="text-ivory">{strikerStats?.runs ?? 0}</strong> ({strikerStats?.balls ?? 0})
                    <span className="text-slate-500 ml-2 hidden sm:inline">
                      {Number(strikerStats?.strikeRate ?? 0).toFixed(0)}
                    </span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300 truncate flex items-center gap-2">
                    <PlayerPortrait name={sc.nonStriker} team={battingTeam} size="sm" />
                    <span className="truncate">{sc.nonStriker || '—'}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-400 shrink-0">
                    <strong className="text-slate-200">{nonStrikerStats?.runs ?? 0}</strong> ({nonStrikerStats?.balls ?? 0})
                    <span className="text-slate-500 ml-2 hidden sm:inline">
                      {Number(nonStrikerStats?.strikeRate ?? 0).toFixed(0)}
                    </span>
                  </span>
                </div>
              </div>

              {/* Bowler */}
              <div className="pt-2 border-t border-arena-700/70 flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-2 text-slate-300 truncate">
                  <PlayerPortrait name={sc.currentBowler} team={bowlingTeam} size="sm" />
                  <span className="font-semibold text-ivory truncate">{sc.currentBowler || '—'}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-300 shrink-0">
                  {bowlerStats
                    ? `${bowlerStats.overs}-${bowlerStats.runsConceded}-${bowlerStats.wickets}`
                    : '—'}
                  {bowlerStats ? (
                    <span className="text-slate-500 ml-2 hidden sm:inline">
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
