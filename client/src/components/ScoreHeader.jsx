import React, { useEffect, useRef, useState } from 'react';
import { Award, ChevronDown, ChevronUp, MapPin, TrendingUp } from 'lucide-react';
import { getTeamMeta, outcomeBadgeStyle, parseTeams } from '../utils/format.js';
import { MediaImage, PlayerPortrait, TeamFlag } from './CricketAssets.jsx';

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
  const latestChip = thisOver.length > 0 ? String(thisOver[thisOver.length - 1]) : '';
  const isEventHighlight = latestChip === '4' || latestChip === '6' || latestChip === 'W';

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

  const matchStatus = String(match.status || 'live').toLowerCase();
  const isNotStarted = (match.lastSeq ?? 0) === 0 && (sc.runs ?? 0) === 0 && (sc.legalBalls ?? 0) === 0;
  const statusLabel =
    matchStatus === 'completed'
      ? 'Completed'
      : matchStatus === 'innings_break'
      ? 'Innings Break'
      : isNotStarted
      ? 'Not Started'
      : `Innings ${match.innings} • Live`;

  return (
    <section
      aria-label="Live match scoreboard"
      className="rounded-[16px] border border-[#24345A] bg-[#0B1220] text-white shadow-surface overflow-hidden"
    >
      {/* Compact match information bar above scoreboard */}
      <div className="px-4 sm:px-6 py-2.5 bg-[#080F26] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          <h1 className="font-display font-bold text-white text-xs sm:text-sm tracking-tight">
            {match.title}
          </h1>
          <span className="text-slate-500" aria-hidden="true">•</span>
          <span className="text-slate-300 font-medium">{match.format || 'T20'}</span>
          <span className="text-slate-500 hidden sm:inline" aria-hidden="true">•</span>
          <span className="inline-flex items-center gap-1 text-slate-300">
            <MapPin className="w-3 h-3 text-[#FBBF24]" aria-hidden="true" />
            {match.venue}
          </span>
          {match.isSimulated !== false ? (
            <span
              className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-bold uppercase tracking-wider"
              title="Automated T20 cricket match simulation backed by persistent database state"
            >
              Simulated match
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setShowTech((s) => !s)}
          aria-expanded={showTech}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-300 hover:text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] rounded px-1.5 py-0.5"
        >
          <span>Technical Details</span>
          {showTech ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Expandable Technical Details Drawer */}
      <div
        className={`px-4 sm:px-6 py-2 bg-[#0E1730] border-b border-white/10 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] font-mono tabular-nums text-slate-300 ${
          showTech ? 'flex' : 'hidden'
        }`}
      >
        <span>Match ID: <strong className="text-white">{match.matchId}</strong></span>
        <span>Cycle #{match.cycleNumber || 1}</span>
        <span>Seq #{lastSeq ?? match.lastSeq ?? 0}</span>
        {wsStatus ? <span>Stream: <strong className="text-emerald-300">{wsStatus}</strong></span> : null}
        {replayedCount > 0 ? <span>Replayed: <strong className="text-sky-300">{replayedCount}</strong></span> : null}
      </div>

      {/* Main Broadcast Scoreboard Stage over Licensed Stadium Photo */}
      <div className="relative overflow-hidden">
        <MediaImage
          src="/images/stadiums/wankhede-night.webp"
          alt="Floodlit cricket stadium at night"
          width={1400}
          height={520}
          priority
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#080F26]/95 via-[#0B1538]/88 to-[#111D48]/92"
          aria-hidden="true"
        />

        <div className="relative z-10 px-4 sm:px-6 py-5 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left: Flags + Batting Team Headline Score */}
          <div className="lg:col-span-7 space-y-4" aria-live="polite" aria-atomic="true">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#EF4444] text-white shadow-sm">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none"
                  aria-hidden="true"
                />
                <span className="text-[10px] font-bold uppercase tracking-[0.14em]">
                  LIVE • {statusLabel}
                </span>
              </div>
              {match.innings === 2 && inn1 ? (
                <span className="text-xs font-mono tabular-nums text-slate-200">
                  1st Inn: <strong className="text-white">{inn1.battingTeam} {inn1.runs}/{inn1.wickets}</strong> ({inn1.overs ?? `${Math.floor((inn1.legalBalls ?? 0) / 6)}.${(inn1.legalBalls ?? 0) % 6}`} ov)
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-5">
              <div className="flex items-center gap-3.5">
                <TeamFlag teamName={battingTeam} size="xl" className="ring-2 ring-white/25" />
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-display font-bold text-lg sm:text-xl text-white tracking-tight">
                      {battingMeta.code}
                    </span>
                    <span className="text-xs text-slate-300 hidden sm:inline">
                      {battingTeam}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span
                      className={`font-display text-5xl sm:text-6xl font-extrabold tabular-nums tracking-tight leading-none text-white inline-block transition-transform duration-300 motion-reduce:transition-none ${
                        scoreFlash ? 'scale-105 text-[#FBBF24] motion-reduce:scale-100' : ''
                      }`}
                    >
                      {sc.runs ?? 0}/{sc.wickets ?? 0}
                    </span>
                    <span className="font-display text-lg sm:text-2xl font-bold tabular-nums text-[#FBBF24]">
                      ({sc.overs ?? '0.0'} ov)
                    </span>
                  </div>
                </div>
              </div>

              <div className="hidden xl:flex items-center gap-2 pl-4 border-l border-white/15">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">vs</span>
                <TeamFlag teamName={bowlingTeam} size="md" className="ring-1 ring-white/20" />
                <span className="font-display text-sm font-semibold text-slate-200">
                  {bowlingMeta.code}
                </span>
              </div>
            </div>

            {/* Key Broadcast Metric Chips */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 font-mono tabular-nums text-slate-200">
                <TrendingUp className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
                CRR <strong className="text-white">{Number(sc.runRate ?? 0).toFixed(2)}</strong>
              </span>

              {sc.target ? (
                <>
                  <span className="px-2.5 py-1 rounded-lg bg-blue-500/20 border border-blue-400/35 font-mono tabular-nums text-blue-200 font-semibold">
                    Target {sc.target}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/35 font-mono tabular-nums text-emerald-200 font-semibold">
                    Need {runsNeeded} • RRR {sc.requiredRunRate ?? '—'}
                  </span>
                </>
              ) : (
                <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 font-mono tabular-nums text-slate-200">
                  Extras <strong className="text-white">{sc.extras?.total ?? 0}</strong>
                </span>
              )}

              {match.lastResult ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-200 font-semibold">
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{match.lastResult}</span>
                </span>
              ) : null}
            </div>
          </div>

          {/* Right: Active Batters, Bowler & This Over Strip */}
          <div className="lg:col-span-5 lg:border-l lg:border-white/15 lg:pl-6 space-y-3.5">
            <div className="rounded-xl bg-white/10 backdrop-blur-sm border border-white/15 p-3.5 space-y-2.5">
              {/* Batters */}
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-300 border-b border-white/15 pb-1.5">
                <span>At the Crease</span>
                <span className="font-mono">R (B) • SR</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white truncate flex items-center gap-2">
                    <PlayerPortrait name={sc.striker} team={battingTeam} size="sm" />
                    <span className="truncate">
                      {sc.striker || '—'}
                      <span className="text-[#FBBF24] font-bold"> *</span>
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-200 shrink-0">
                    <strong className="text-white">{strikerStats?.runs ?? 0}</strong> ({strikerStats?.balls ?? 0})
                    <span className="text-slate-400 ml-2 hidden sm:inline">
                      {Number(strikerStats?.strikeRate ?? 0).toFixed(0)}
                    </span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-200 truncate flex items-center gap-2">
                    <PlayerPortrait name={sc.nonStriker} team={battingTeam} size="sm" />
                    <span className="truncate">{sc.nonStriker || '—'}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-300 shrink-0">
                    <strong className="text-white">{nonStrikerStats?.runs ?? 0}</strong> ({nonStrikerStats?.balls ?? 0})
                    <span className="text-slate-400 ml-2 hidden sm:inline">
                      {Number(nonStrikerStats?.strikeRate ?? 0).toFixed(0)}
                    </span>
                  </span>
                </div>
              </div>

              {/* Bowler */}
              <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-2 text-slate-200 truncate">
                  <PlayerPortrait name={sc.currentBowler} team={bowlingTeam} size="sm" />
                  <span className="font-semibold text-white truncate">{sc.currentBowler || '—'}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-200 shrink-0">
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
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-300 mr-0.5">
                This Over
              </span>
              {thisOver.length === 0 ? (
                <span className="text-xs text-slate-300 italic">New over starting…</span>
              ) : (
                thisOver.map((item, idx) => {
                  const isLast = idx === thisOver.length - 1;
                  return (
                    <span
                      key={`${idx}-${item}`}
                      className={`min-w-[28px] h-7 px-1.5 inline-flex items-center justify-center rounded-full border font-mono text-[11px] tabular-nums ${outcomeBadgeStyle(
                        item
                      )} ${
                        isLast && isEventHighlight
                          ? 'ring-2 ring-[#FBBF24] animate-pulse motion-reduce:animate-none'
                          : ''
                      }`}
                    >
                      {item}
                    </span>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
