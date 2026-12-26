import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Flame,
  Newspaper,
  Radio,
  RefreshCw,
  Target,
  Trophy,
  WifiOff
} from 'lucide-react';
import { api } from '../api/client.js';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { MediaImage, TeamFlag } from '../components/CricketAssets.jsx';
import { formatBallOverLabel, getTeamMeta, parseTeams } from '../utils/format.js';

function buildMatchNews({ match, balls }) {
  if (!match) return [];
  const cycle = match.cycleNumber;
  const cycleBalls = [...(balls || [])]
    .filter((b) => cycle == null || b.cycleNumber === cycle)
    .sort((a, b) => a.seq - b.seq);

  if (cycleBalls.length === 0) return [];

  const items = [];
  const batterTotals = new Map();
  const bowlerWickets = new Map();
  const overAgg = new Map();

  for (const b of cycleBalls) {
    const overLabel = formatBallOverLabel(b);

    // Aggregate over stats for >= 11 run overs
    const overKey = `${b.innings}-${b.over}`;
    const prevOver = overAgg.get(overKey) || {
      innings: b.innings,
      over: b.over,
      battingTeam: b.battingTeam,
      bowler: b.bowler,
      runs: 0,
      wickets: 0,
      legalCount: 0,
      lastSeq: b.seq,
      lastBallLabel: overLabel,
      ended: false
    };
    prevOver.runs += b.totalRuns ?? 0;
    if (b.isWicket) prevOver.wickets += 1;
    if (b.isLegal !== false) prevOver.legalCount += 1;
    if (b.inningsEnded) prevOver.ended = true;
    prevOver.lastSeq = b.seq;
    prevOver.lastBallLabel = overLabel;
    overAgg.set(overKey, prevOver);

    // Batter 50 / 100 milestones
    const extrasType = b.extras?.type || b.extrasType || 'none';
    const runsOffBat = b.runsOffBat ?? b.batterRuns ?? 0;
    const dismissalType = b.wicketType || b.dismissalType || 'out';
    if (b.batter && extrasType !== 'wide') {
      const bKey = `${b.innings}-${b.batter}`;
      const prevRuns = batterTotals.get(bKey) || 0;
      const nextRuns = prevRuns + runsOffBat;
      batterTotals.set(bKey, nextRuns);

      if (prevRuns < 50 && nextRuns >= 50) {
        items.push({
          id: `fifty-${b.seq}`,
          category: 'milestones',
          seq: b.seq + 0.01,
          badge: 'Milestone · 50',
          badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
          icon: Award,
          overText: `Inn ${b.innings} · ${overLabel}`,
          headline: `Half-century for ${b.batter} (${nextRuns} runs)`,
          detail: `${b.batter} brings up a fifty for ${b.battingTeam}, taking the team score to ${b.snapshot?.runs ?? 0}/${b.snapshot?.wickets ?? 0}.`
        });
      }
      if (prevRuns < 100 && nextRuns >= 100) {
        items.push({
          id: `hundred-${b.seq}`,
          category: 'milestones',
          seq: b.seq + 0.02,
          badge: 'Milestone · 100',
          badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
          icon: Trophy,
          overText: `Inn ${b.innings} · ${overLabel}`,
          headline: `Century for ${b.batter} (${nextRuns} runs)`,
          detail: `${b.batter} reaches the 100-run landmark for ${b.battingTeam} against ${b.bowlingTeam}.`
        });
      }
    }

    // Wickets & Bowler 3rd wicket milestone
    if (b.isWicket) {
      items.push({
        id: `wkt-${b.seq}`,
        category: 'wickets',
        seq: b.seq,
        badge: 'Wicket',
        badgeClass: 'bg-red-100 text-red-800 border-red-200',
        icon: Target,
        overText: `Inn ${b.innings} · ${overLabel}`,
        headline: `${b.bowler} dismisses ${b.batter} (${dismissalType})`,
        detail: `${b.bowlingTeam} strike as ${b.battingTeam} move to ${b.snapshot?.runs ?? 0}/${b.snapshot?.wickets ?? 0} in ${b.snapshot?.overs || '0.0'} overs.`
      });

      if (b.bowler && dismissalType !== 'runOut') {
        const bwKey = `${b.innings}-${b.bowler}`;
        const prevW = bowlerWickets.get(bwKey) || 0;
        const nextW = prevW + 1;
        bowlerWickets.set(bwKey, nextW);
        if (prevW < 3 && nextW >= 3) {
          items.push({
            id: `three-wkt-${b.seq}`,
            category: 'milestones',
            seq: b.seq + 0.03,
            badge: '3-Wicket Haul',
            badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
            icon: Award,
            overText: `Inn ${b.innings} · ${overLabel}`,
            headline: `${b.bowler} claims a third wicket!`,
            detail: `${b.bowler} picks up wicket #3 in Innings ${b.innings} by dismissing ${b.batter}.`
          });
        }
      }
    }

    // Innings break
    if (b.inningsEnded && !b.matchEnded) {
      items.push({
        id: `inn-break-${b.seq}`,
        category: 'results',
        seq: b.seq + 0.1,
        badge: 'Innings Break',
        badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
        icon: Radio,
        overText: `Inn ${b.innings} · ${overLabel}`,
        headline: `${b.battingTeam} finishes Innings ${b.innings} on ${b.snapshot?.runs ?? 0}/${b.snapshot?.wickets ?? 0}`,
        detail: `Completed in ${b.snapshot?.overs || '20.0'} overs (RR ${Number(b.snapshot?.runRate || 0).toFixed(2)}). Target set: ${(b.snapshot?.runs ?? 0) + 1}.`
      });
    }

    // Match result
    if (b.matchEnded && b.resultText) {
      items.push({
        id: `result-${b.seq}`,
        category: 'results',
        seq: b.seq + 0.2,
        badge: 'Match Result',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
        icon: Trophy,
        overText: `Inn ${b.innings} · ${overLabel}`,
        headline: b.resultText,
        detail: `Simulated T20 cycle #${b.cycleNumber} concluded at ${match.venue || 'Wankhede Stadium, Mumbai'}.`
      });
    }
  }

  // Over with 11 or more runs (completed overs)
  const completedKeys = new Set(
    (match.recentOvers || [])
      .filter((o) => o.cycleNumber === cycle)
      .map((o) => `${o.innings}-${o.over}`)
  );

  for (const [key, ov] of overAgg.entries()) {
    if (ov.runs >= 11 && (ov.legalCount >= 6 || ov.ended || completedKeys.has(key))) {
      items.push({
        id: `big-over-${ov.innings}-${ov.over}`,
        category: 'big_overs',
        seq: ov.lastSeq + 0.05,
        badge: 'Big Over',
        badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
        icon: Flame,
        overText: `Inn ${ov.innings} · Over ${ov.over}`,
        headline: `Over ${ov.over} yields ${ov.runs} runs for ${ov.battingTeam}`,
        detail: `${ov.battingTeam} scored ${ov.runs} runs off ${ov.bowler} in Over ${ov.over}${ov.wickets ? ` with ${ov.wickets} wicket(s)` : ''}.`
      });
    }
  }

  return items.sort((a, b) => b.seq - a.seq);
}

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'wickets', label: 'Wickets' },
  { id: 'milestones', label: 'Milestones' },
  { id: 'big_overs', label: 'Big overs' },
  { id: 'results', label: 'Results' }
];

export function NewsPage() {
  const matchId = 'demo';
  const [searchParams, setSearchParams] = useSearchParams();
  const filterParam = searchParams.get('filter');
  const initialFilter = FILTERS.some((f) => f.id === filterParam) ? filterParam : 'all';

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [lastSeq, setLastSeq] = useState(0);
  const [activeFilter, setActiveFilter] = useState(initialFilter);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (filterParam && FILTERS.some((f) => f.id === filterParam) && filterParam !== activeFilter) {
      setActiveFilter(filterParam);
    }
  }, [filterParam]);

  const selectFilter = (id) => {
    setActiveFilter(id);
    const next = new URLSearchParams(searchParams);
    if (id === 'all') next.delete('filter');
    else next.set('filter', id);
    setSearchParams(next, { replace: true });
  };

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const res = await api.getMatch(matchId);
      const m = res?.match || null;
      setMatch(m);
      setLastSeq(m?.lastSeq || 0);

      let initialBalls = [...(m?.recentBalls || [])];
      if ((m?.lastSeq || 0) > initialBalls.length) {
        try {
          const ballsRes = await api.getBalls(matchId, Math.max(0, (m.lastSeq || 0) - 260));
          if (Array.isArray(ballsRes?.balls) && ballsRes.balls.length > 0) {
            initialBalls = ballsRes.balls;
          }
        } catch {
          // keep recentBalls fallback
        }
      }
      setBalls(initialBalls);
    } catch (err) {
      setError(err.message || 'Unable to load match news.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBall = useCallback(
    (msg) => {
      const incoming = msg?.ball;
      if (!incoming) return;
      setLastSeq((prev) => Math.max(prev, msg.seq));

      let cycleChanged = false;
      setMatch((prev) => {
        if (!prev) return prev;
        const nextCycle =
          msg.predictionWindow?.cycleNumber ?? incoming.cycleNumber ?? prev.cycleNumber;
        if (nextCycle !== prev.cycleNumber) cycleChanged = true;
        return {
          ...prev,
          lastSeq: Math.max(prev.lastSeq || 0, msg.seq),
          cycleNumber: nextCycle,
          innings: msg.predictionWindow?.innings ?? incoming.innings ?? prev.innings,
          scorecard: msg.scorecard || incoming.snapshot || prev.scorecard
        };
      });

      setBalls((prev) => {
        if (cycleChanged) return [incoming];
        if (prev.some((b) => b.seq === msg.seq)) return prev;
        return [...prev, incoming].slice(-260);
      });

      if (!msg.replayed && (cycleChanged || incoming.legalBallNumberInOver === 6 || incoming.inningsEnded)) {
        api
          .getMatch(matchId)
          .then((res) => {
            if (res?.match) setMatch(res.match);
          })
          .catch(() => {});
      }
    },
    [matchId]
  );

  const handleSync = useCallback(() => {
    loadData();
  }, [loadData]);

  const { status: wsStatus, replayedCount } = useMatchSocket({
    matchId,
    initialSeq: lastSeq,
    enabled: !loading && !error && Boolean(match),
    onBall: handleBall,
    onSync: handleSync
  });

  const allItems = useMemo(() => buildMatchNews({ match, balls }), [match, balls]);

  const counts = useMemo(() => {
    const c = { all: allItems.length, wickets: 0, milestones: 0, big_overs: 0, results: 0 };
    for (const item of allItems) {
      if (c[item.category] !== undefined) c[item.category] += 1;
    }
    return c;
  }, [allItems]);

  const filteredItems = useMemo(() => {
    if (activeFilter === 'all') return allItems;
    return allItems.filter((item) => item.category === activeFilter);
  }, [allItems, activeFilter]);

  const featuredItem = filteredItems[0] || null;
  const listItems = filteredItems.slice(1);

  const sc = match?.scorecard || {};
  const [teamA, teamB] = match ? parseTeams(match.title) : ['India', 'Australia'];
  const battingTeam = sc.battingTeam || teamA;
  const bowlingTeam =
    String(battingTeam).toLowerCase() === String(teamA).toLowerCase() ? teamB : teamA;
  const battingMeta = getTeamMeta(battingTeam);
  const bowlingMeta = getTeamMeta(bowlingTeam);
  const inn1 = match?.inningsData?.find((i) => i.innings === 1);
  const isDisconnected = wsStatus === 'offline' || wsStatus === 'reconnecting';

  return (
    <div className="min-h-screen bg-[#F1F5FF] text-[#111D48] flex flex-col overflow-x-hidden">
      <Navbar wsStatus={wsStatus} replayedCount={replayedCount} />

      <main
        id="main-content"
        className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-5 py-5 pb-24 md:pb-10 space-y-5"
      >
        {/* 1. SMALL BANNER */}
        <header className="relative overflow-hidden rounded-[16px] bg-[#0B1220] text-white shadow-surface">
          <MediaImage
            src="/images/stadiums/wankhede-night.webp"
            alt="Floodlit cricket stadium at night"
            width={1400}
            height={360}
            priority
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#080F26]/95 via-[#0B1538]/88 to-[#111D48]/92"
            aria-hidden="true"
          />
          <div className="relative z-10 px-5 py-4 sm:px-6 sm:py-5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EF233C] text-white text-[10px] font-bold uppercase tracking-wider">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  LIVE
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-bold uppercase tracking-wider">
                  From the simulated match
                </span>
              </div>
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-white">
                Match News
              </h1>
            </div>

            <button
              type="button"
              onClick={loadData}
              aria-label="Refresh match news"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/25 bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        {isDisconnected && !loading && !error ? (
          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 flex items-center gap-2 font-semibold"
          >
            <WifiOff className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span>Live connection interrupted — news updates will resync automatically.</span>
          </div>
        ) : null}

        {/* 2. FILTER CHIPS */}
        <div
          role="tablist"
          aria-label="News categories"
          className="rounded-[16px] bg-white border border-[#DCE4F2] shadow-surface p-2 flex items-center gap-2 overflow-x-auto no-scrollbar"
        >
          {FILTERS.map((f) => {
            const selected = activeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectFilter(f.id)}
                className={`min-h-[44px] shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF] ${
                  selected
                    ? 'bg-[#111D48] text-white'
                    : 'bg-[#F8FAFF] text-[#334155] border border-[#DCE4F2] hover:border-[#007BFF]'
                }`}
              >
                <span>{f.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                    selected ? 'bg-white/20 text-white' : 'bg-[#E2E8F0] text-[#111D48]'
                  }`}
                >
                  {counts[f.id]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Loading / Error / Empty / Content */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5" aria-busy="true" aria-label="Loading match news">
            <div className="lg:col-span-8 space-y-3">
              <div className="h-44 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none" />
              <div className="h-28 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="lg:col-span-4 h-52 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-[16px] border border-red-200 bg-white p-10 text-center space-y-3 shadow-surface"
          >
            <AlertCircle className="w-9 h-9 text-[#EF233C] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#111D48]">Unable to load match news</h2>
            <p className="text-xs text-[#475569]">{error}</p>
            <button
              type="button"
              onClick={loadData}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#007BFF] text-white text-xs font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT: Featured Card + News List */}
            <div className="lg:col-span-8 space-y-4 min-w-0">
              {allItems.length === 0 ? (
                <div className="rounded-[16px] border border-[#DCE4F2] bg-white p-10 text-center space-y-2 shadow-surface">
                  <Newspaper className="w-8 h-8 text-[#007BFF] mx-auto" aria-hidden="true" />
                  <h2 className="font-display text-xl font-bold text-[#111D48]">No news yet</h2>
                  <p className="text-xs text-[#475569]">
                    Match news updates will appear here as wickets, milestones, big overs, and results happen.
                  </p>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="rounded-[16px] border border-[#DCE4F2] bg-white p-8 text-center space-y-3 shadow-surface">
                  <Newspaper className="w-7 h-7 text-[#64748B] mx-auto" aria-hidden="true" />
                  <h2 className="font-display text-lg font-bold text-[#111D48]">
                    No {FILTERS.find((f) => f.id === activeFilter)?.label.toLowerCase()} updates yet
                  </h2>
                  <button
                    type="button"
                    onClick={() => selectFilter('all')}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#111D48] text-white text-xs font-bold"
                  >
                    Show all news ({allItems.length})
                  </button>
                </div>
              ) : (
                <>
                  {/* 3. LARGE FEATURED CARD FOR LATEST EVENT */}
                  {featuredItem ? (
                    <article
                      aria-label="Latest match news highlight"
                      className="rounded-[16px] border border-[#DCE4F2] bg-gradient-to-br from-[#0B1220] via-[#121D3D] to-[#1A2952] text-white p-5 sm:p-6 shadow-surface space-y-3 transition-all duration-300 motion-reduce:transition-none"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FFB800] text-[#111D48] text-[10px] font-extrabold uppercase tracking-wider">
                            Latest · {featuredItem.badge}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-white font-mono text-[11px] font-bold tabular-nums">
                            {featuredItem.overText}
                          </span>
                        </div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                          From the simulated match
                        </span>
                      </div>

                      <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white leading-snug">
                        {featuredItem.headline}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                        {featuredItem.detail}
                      </p>

                      <div className="pt-1">
                        <Link
                          to={`/matches/${matchId}`}
                          className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-full bg-gradient-to-r from-[#FFD600] to-[#FF9800] text-[#111D48] text-xs font-extrabold"
                        >
                          View in Match Centre
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  ) : null}

                  {/* 4. NEWS LIST BELOW */}
                  {listItems.length > 0 ? (
                    <ul className="space-y-3">
                      {listItems.map((item) => {
                        const Icon = item.icon || Newspaper;
                        return (
                          <li
                            key={item.id}
                            className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition-colors hover:border-[#007BFF]/60 motion-reduce:transition-none"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <span
                                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${item.badgeClass}`}
                              >
                                <Icon className="w-4 h-4" aria-hidden="true" />
                              </span>
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider ${item.badgeClass}`}
                                  >
                                    {item.badge}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-[#F1F5FF] text-[#111D48] font-mono text-[11px] font-bold tabular-nums">
                                    {item.overText}
                                  </span>
                                  <span className="text-[10px] font-semibold text-[#64748B]">
                                    From the simulated match
                                  </span>
                                </div>
                                <h3 className="font-display font-bold text-base text-[#111D48]">
                                  {item.headline}
                                </h3>
                                <p className="text-xs text-[#475569]">{item.detail}</p>
                              </div>
                            </div>

                            <Link
                              to={`/matches/${matchId}`}
                              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full border border-[#DCE4F2] bg-[#F8FAFF] hover:border-[#007BFF] text-xs font-bold text-[#111D48] shrink-0 transition"
                            >
                              View in Match Centre
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </>
              )}
            </div>

            {/* RIGHT: Small Live Scorecard */}
            <aside className="lg:col-span-4 lg:sticky lg:top-[76px] min-w-0">
              <section
                aria-label="Live match scorecard"
                className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface overflow-hidden"
              >
                <div className="px-4 py-3 bg-[#111D48] text-white flex items-center justify-between">
                  <span className="font-display font-bold text-sm">Live Scorecard</span>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#EF233C] text-[10px] font-bold uppercase">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none" />
                    LIVE
                  </span>
                </div>

                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <TeamFlag teamName={battingTeam} size="sm" />
                      <span className="font-bold text-sm text-[#111D48]">{battingMeta.code}</span>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="font-display font-extrabold text-2xl text-[#111D48]">
                        {sc.runs ?? 0}/{sc.wickets ?? 0}
                      </span>
                      <span className="text-xs font-semibold text-[#64748B] ml-1.5">
                        ({sc.overs || '0.0'} ov)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#DCE4F2] text-xs">
                    <div className="flex items-center gap-2">
                      <TeamFlag teamName={bowlingTeam} size="sm" />
                      <span className="font-semibold text-[#475569]">{bowlingMeta.code}</span>
                    </div>
                    <span className="text-[#475569] tabular-nums">
                      {inn1 && match?.innings === 2
                        ? `${inn1.runs}/${inn1.wickets} (${inn1.overs} ov)`
                        : 'Yet to bat'}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-[#DCE4F2] flex items-center justify-between text-xs tabular-nums text-[#475569]">
                    <span>
                      CRR: <strong className="text-[#111D48]">{Number(sc.runRate || 0).toFixed(2)}</strong>
                    </span>
                    {sc.target ? (
                      <span>
                        Target: <strong className="text-[#007BFF]">{sc.target}</strong>
                      </span>
                    ) : null}
                  </div>

                  <Link
                    to={`/matches/${matchId}`}
                    className="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#111D48] hover:bg-[#1a2b66] text-white text-xs font-bold transition"
                  >
                    View in Match Centre
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </section>
            </aside>
          </div>
        )}
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
