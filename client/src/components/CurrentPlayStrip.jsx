import React, { useEffect, useMemo, useRef } from 'react';
import { PlayerPortrait } from './CricketAssets.jsx';

function BatIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-4 h-4 text-amber-700 shrink-0"
      fill="currentColor"
      aria-label="On strike"
    >
      <path d="M20.6 2.1a1.1 1.1 0 0 1 1.5 1.5l-5.1 5.1 1.1 1.1a.9.9 0 0 1 0 1.3l-9.2 9.2a2.1 2.1 0 0 1-3 0l-1.2-1.2a2.1 2.1 0 0 1 0-3l9.2-9.2a.9.9 0 0 1 1.3 0l1.1 1.1 4.3-4.3Z" />
    </svg>
  );
}

function RedBallIcon() {
  return (
    <span
      className="w-3.5 h-3.5 rounded-full bg-red-600 border border-red-800 inline-flex items-center justify-center shrink-0 shadow-xs"
      aria-hidden="true"
    >
      <span className="w-2 h-[1.5px] bg-white/85 rotate-[-30deg] rounded-full" />
    </span>
  );
}

function chipClass(outcome) {
  const val = String(outcome || '').trim();
  if (val === '4') return 'bg-teal-500 text-white border-teal-600';
  if (val === '6') return 'bg-emerald-600 text-white border-emerald-700';
  if (val === 'W') return 'bg-red-700 text-white border-red-800';
  return 'bg-white text-[#111D48] border-slate-300';
}

function formatChipLabel(ball) {
  const raw = String(ball?.outcome ?? ball?.totalRuns ?? '0');
  if (raw === 'Wd') return 'wd';
  if (raw === 'Nb') return 'nb';
  if (raw === 'Lb') return 'lb';
  if (raw === 'B') return 'b';
  return raw;
}

export function CurrentPlayStrip({ match, balls = [] }) {
  const sc = match?.scorecard || {};
  const activeInn = match?.inningsData?.find((i) => i.innings === match.innings);
  const strikerStats = activeInn?.batters?.find((b) => b.name === sc.striker);
  const nonStrikerStats = activeInn?.batters?.find((b) => b.name === sc.nonStriker);
  const bowlerStats = activeInn?.bowlers?.find((bw) => bw.name === sc.currentBowler);

  const battingTeam = sc.battingTeam || 'India';
  const bowlingTeam = String(battingTeam).toLowerCase().includes('india') ? 'Australia' : 'India';

  // Filter loaded balls to the current cycle & innings, sorted ascending by seq
  const currentInningsBalls = useMemo(() => {
    if (!match) return [];
    const cycle = match.cycleNumber;
    const inn = match.innings;
    return [...balls]
      .filter((b) => (cycle == null || b.cycleNumber === cycle) && (inn == null || b.innings === inn))
      .sort((a, b) => a.seq - b.seq);
  }, [balls, match]);

  // Derive Last Wicket & Partnership accurately from currentInningsBalls + inningsData
  const { partnershipText, lastWicket } = useMemo(() => {
    const wicketsCount = sc.wickets ?? 0;
    if (wicketsCount === 0) {
      return {
        partnershipText: `${sc.runs ?? 0}(${sc.legalBalls ?? 0})`,
        lastWicket: null
      };
    }

    let lastWktBall = null;
    for (let i = currentInningsBalls.length - 1; i >= 0; i -= 1) {
      if (currentInningsBalls[i]?.isWicket) {
        lastWktBall = currentInningsBalls[i];
        break;
      }
    }

    if (!lastWktBall) {
      return { partnershipText: '—', lastWicket: null };
    }

    const sinceWicket = currentInningsBalls.filter((b) => b.seq > lastWktBall.seq);
    const pRuns = sinceWicket.reduce((sum, b) => sum + (b.totalRuns ?? 0), 0);
    const pBalls = sinceWicket.filter((b) => b.isLegal !== false).length;

    const wktBatterName = lastWktBall.dismissedBatter || lastWktBall.batter;
    const wktBatterStats = activeInn?.batters?.find((b) => b.name === wktBatterName);

    return {
      partnershipText: `${pRuns}(${pBalls})`,
      lastWicket: {
        name: wktBatterName,
        runs: wktBatterStats?.runs ?? null,
        balls: wktBatterStats?.balls ?? null
      }
    };
  }, [sc.wickets, sc.runs, sc.legalBalls, currentInningsBalls, activeInn]);

  // Group current innings balls by over
  const overGroups = useMemo(() => {
    const map = new Map();
    for (const b of currentInningsBalls) {
      const ov = b.over || 1;
      if (!map.has(ov)) map.set(ov, []);
      map.get(ov).push(b);
    }

    const summaryMap = new Map();
    for (const s of match?.recentOvers || []) {
      if (
        (match?.cycleNumber == null || s.cycleNumber === match.cycleNumber) &&
        (match?.innings == null || s.innings === match.innings)
      ) {
        summaryMap.set(s.over, s.runs);
      }
    }

    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([overNum, overBalls]) => {
        const legalCount = overBalls.filter((b) => b.isLegal !== false).length;
        const computedRuns = overBalls.reduce((sum, b) => sum + (b.totalRuns ?? 0), 0);
        const totalRuns = summaryMap.has(overNum) ? summaryMap.get(overNum) : computedRuns;
        return {
          overNum,
          balls: overBalls,
          legalCount,
          totalRuns
        };
      });
  }, [currentInningsBalls, match?.recentOvers, match?.cycleNumber, match?.innings]);

  // Auto-scroll to the latest over unless the user scrolled back to inspect earlier overs
  const timelineRef = useRef(null);
  const stickToLatestRef = useRef(true);

  const handleTimelineScroll = () => {
    const el = timelineRef.current;
    if (!el) return;
    const distanceFromRight = el.scrollWidth - (el.scrollLeft + el.clientWidth);
    stickToLatestRef.current = distanceFromRight <= 40;
  };

  useEffect(() => {
    const el = timelineRef.current;
    if (!el || !stickToLatestRef.current) return;
    el.scrollLeft = el.scrollWidth;
  }, [overGroups]);

  if (!match) return null;

  const isMatchActive =
    String(match.status || 'live').toLowerCase() === 'live' && (sc.wickets ?? 0) < 10;

  return (
    <section
      aria-label="Current play strip"
      className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface overflow-hidden"
    >
      {/* TOP ROW: Two batters side by side + vertical divider + current bowler */}
      <div className="px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-start md:gap-8 gap-4 border-b border-[#DCE4F2]">
        {/* Batters side by side (1 row on mobile & desktop) */}
        <div className="grid grid-cols-2 gap-3 md:flex md:items-center md:gap-6 min-w-0">
          {/* Striker */}
          <div className="flex items-center gap-3 min-w-0">
            <PlayerPortrait name={sc.striker} team={battingTeam} size="lg" />
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs sm:text-sm font-medium text-[#475569] truncate">
                {sc.striker || '—'}
              </div>
              <div className="flex items-center gap-1.5 tabular-nums">
                <span className="font-display font-extrabold text-xl leading-none text-[#111D48]">
                  {strikerStats?.runs ?? 0}
                </span>
                <span className="text-xs font-medium text-[#64748B]">
                  ({strikerStats?.balls ?? 0})
                </span>
                <BatIcon />
              </div>
            </div>
          </div>

          <span className="hidden md:inline-flex items-center justify-center text-xs font-bold text-[#94A3B8] select-none" aria-hidden="true">
            +
          </span>

          {/* Non-striker */}
          <div className="flex items-center gap-3 min-w-0">
            <PlayerPortrait name={sc.nonStriker} team={battingTeam} size="lg" />
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs sm:text-sm font-medium text-[#475569] truncate">
                {sc.nonStriker || '—'}
              </div>
              <div className="flex items-baseline gap-1 tabular-nums">
                <span className="font-display font-extrabold text-xl leading-none text-[#111D48]">
                  {nonStrikerStats?.runs ?? 0}
                </span>
                <span className="text-xs font-medium text-[#64748B]">
                  ({nonStrikerStats?.balls ?? 0})
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Vertical Divider */}
        <div className="hidden md:block w-px h-11 bg-[#DCE4F2] shrink-0" aria-hidden="true" />

        {/* Current Bowler */}
        <div className="pt-3 border-t border-[#DCE4F2] md:pt-0 md:border-t-0 flex items-center justify-between md:justify-end gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <PlayerPortrait name={sc.currentBowler} team={bowlingTeam} size="lg" />
              <span className="absolute -bottom-0.5 -left-1">
                <RedBallIcon />
              </span>
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs sm:text-sm font-medium text-[#475569] truncate">
                {sc.currentBowler || '—'}
              </div>
              <div className="flex items-baseline gap-1 tabular-nums text-xs text-[#64748B]">
                <span className="font-display font-extrabold text-xl leading-none text-[#111D48]">
                  {bowlerStats ? `${bowlerStats.wickets}-${bowlerStats.runsConceded}` : '0-0'}
                </span>
                <span>({bowlerStats?.overs || '0.0'})</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MIDDLE ROW: Partnership & Last Wicket */}
      <div className="px-5 py-2.5 bg-white border-b border-[#DCE4F2] flex flex-wrap items-center gap-x-6 gap-y-1 text-xs">
        <div className="tabular-nums text-[#475569]">
          <span className="font-semibold text-[#64748B]">P&apos;ship: </span>
          <strong className="text-[#111D48] font-bold">{partnershipText}</strong>
        </div>

        <div className="tabular-nums text-[#475569]">
          <span className="font-semibold text-[#64748B]">Last Wkt: </span>
          {lastWicket ? (
            <span>
              <span className="text-[#007BFF] font-semibold">{lastWicket.name}</span>
              {lastWicket.runs != null ? (
                <span className="ml-1 font-bold text-[#111D48]">
                  {lastWicket.runs}({lastWicket.balls})
                </span>
              ) : null}
            </span>
          ) : (
            <span className="text-[#64748B]">None</span>
          )}
        </div>
      </div>

      {/* BOTTOM ROW: Horizontally scrolling over-by-over timeline with mobile edge fade */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none sm:hidden absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-white to-transparent z-10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none sm:hidden absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-white to-transparent z-10"
        />
        <div
          ref={timelineRef}
          onScroll={handleTimelineScroll}
          aria-label="Over by over ball timeline"
          className="px-5 py-3.5 overflow-x-auto flex items-center gap-4 no-scrollbar"
        >
          {overGroups.length === 0 ? (
            <span className="text-xs text-[#64748B] italic">Waiting for first delivery…</span>
          ) : (
            overGroups.map((grp, idx) => {
              const isLatestOver = idx === overGroups.length - 1;
              const showNextEmpty = isLatestOver && isMatchActive && grp.legalCount < 6;
              return (
                <div
                  key={grp.overNum}
                  className={`flex items-center gap-2 shrink-0 ${
                    idx < overGroups.length - 1 ? 'pr-4 border-r border-[#DCE4F2]' : ''
                  }`}
                >
                  <span className="text-xs font-bold text-[#64748B] whitespace-nowrap tabular-nums">
                    Over {grp.overNum}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {grp.balls.map((b) => {
                      const label = formatChipLabel(b);
                      return (
                        <span
                          key={b.seq}
                          title={`Over ${grp.overNum}: ${b.bowler} to ${b.batter} (${label})`}
                          className={`w-8 h-8 rounded-full border inline-flex items-center justify-center text-xs font-extrabold tabular-nums shrink-0 ${chipClass(
                            b.outcome
                          )}`}
                        >
                          {label}
                        </span>
                      );
                    })}

                    {showNextEmpty ? (
                      <span
                        aria-label="Next delivery pending"
                        className="w-8 h-8 rounded-full border-2 border-dashed border-slate-300 bg-transparent inline-block shrink-0"
                      />
                    ) : null}
                  </div>

                  <span className="text-xs font-extrabold text-[#111D48] tabular-nums whitespace-nowrap ml-0.5">
                    = {grp.totalRuns}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
