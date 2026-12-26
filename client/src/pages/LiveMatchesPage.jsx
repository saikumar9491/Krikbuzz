import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquare,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  Trophy,
  WifiOff,
  X
} from 'lucide-react';
import { api } from '../api/client.js';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { MediaImage, PlayerPortrait, TeamFlag } from '../components/CricketAssets.jsx';
import { getTeamMeta, outcomeBadgeStyle, parseTeams } from '../utils/format.js';

function formatOversFallback(inn) {
  if (inn?.oversDisplay) return inn.oversDisplay;
  if (Number.isFinite(inn?.legalBalls)) {
    return `${Math.floor(inn.legalBalls / 6)}.${inn.legalBalls % 6}`;
  }
  return null;
}

function getBallLabel(ball) {
  if (ball?.outcome) return String(ball.outcome);
  if (ball?.isWicket) return 'W';
  if (ball?.extrasType === 'wide') return 'Wd';
  if (ball?.extrasType === 'noBall') return 'Nb';
  return String(ball?.totalRuns ?? 0);
}

function getMatchCategory(match) {
  const status = String(match?.status || '').toLowerCase();
  if (status === 'upcoming' || status === 'scheduled') return 'upcoming';
  if (status === 'completed' || status === 'finished' || status === 'ended') return 'completed';
  return 'live';
}

function formatDateGroupLabel(dateInput) {
  if (!dateInput) return 'Today';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return 'Today';
  const now = new Date();
  const isSameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  const formatted = d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
  return isSameDay ? `Today · ${formatted}` : formatted;
}

function formatLocalTime(dateInput) {
  if (!dateInput) return 'TBD';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return 'TBD';
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function LiveMatchesPage() {
  const [matches, setMatches] = useState([]);
  const [featured, setFeatured] = useState(null);
  const [balls, setBalls] = useState([]);
  const [lastSeq, setLastSeq] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [inningsBreak, setInningsBreak] = useState(false);
  const [matchFinishedMsg, setMatchFinishedMsg] = useState(null);

  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadMatches = useCallback(async () => {
    setError(null);
    try {
      const listRes = await api.listMatches();
      const list = Array.isArray(listRes?.matches) ? listRes.matches : [];
      setMatches(list);

      const primary = list.find((m) => m.matchId === 'demo') || list[0] || null;
      if (!primary) {
        setFeatured(null);
        setBalls([]);
        return;
      }

      const detailRes = await api.getMatch(primary.matchId);
      if (detailRes?.match) {
        const m = detailRes.match;
        setFeatured(m);
        setLastSeq(m.lastSeq || 0);
        setBalls([...(m.recentBalls || [])].reverse());
      }
    } catch (err) {
      setError(err.message || 'Unable to load live matches.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const featuredId = featured?.matchId || 'demo';

  const handleBall = useCallback(
    (msg) => {
      const incoming = msg.ball;
      if (!incoming) return;
      setLastSeq((prev) => Math.max(prev, msg.seq));

      let needsRefresh = false;
      setFeatured((prev) => {
        if (!prev) return prev;
        const nextInnings = msg.predictionWindow?.innings ?? incoming.innings ?? prev.innings;
        const nextCycle = msg.predictionWindow?.cycleNumber ?? incoming.cycleNumber ?? prev.cycleNumber;
        if (nextInnings !== prev.innings || nextCycle !== prev.cycleNumber) {
          needsRefresh = true;
        }
        return {
          ...prev,
          lastSeq: Math.max(prev.lastSeq || 0, msg.seq),
          innings: nextInnings,
          cycleNumber: nextCycle,
          scorecard: msg.scorecard || incoming.snapshot || prev.scorecard,
          lastResult: incoming.resultText || prev.lastResult
        };
      });

      setBalls((prev) => {
        if (prev.some((b) => b.seq === msg.seq)) return prev;
        return [incoming, ...prev].slice(0, 12);
      });

      if (!msg.replayed) {
        if (incoming.matchEnded) {
          setMatchFinishedMsg(incoming.resultText || 'Match completed — next simulated cycle starting.');
          setInningsBreak(false);
        } else if (incoming.inningsEnded) {
          setInningsBreak(true);
          setMatchFinishedMsg(null);
        } else {
          setInningsBreak(false);
          setMatchFinishedMsg(null);
        }
      }

      if (
        !msg.replayed &&
        (needsRefresh ||
          incoming.isWicket ||
          incoming.legalBallNumberInOver === 6 ||
          incoming.inningsEnded ||
          incoming.matchEnded)
      ) {
        api
          .getMatch(featuredId)
          .then((res) => {
            if (res?.match) {
              setFeatured(res.match);
              setBalls([...(res.match.recentBalls || [])].reverse());
            }
          })
          .catch(() => {});
      }
    },
    [featuredId]
  );

  const handleCommentary = useCallback((msg) => {
    setBalls((prev) =>
      prev.map((b) =>
        b.seq === msg.seq
          ? { ...b, aiCommentary: msg.commentary, commentarySource: msg.commentarySource || 'ai' }
          : b
      )
    );
  }, []);

  const handleSync = useCallback(() => {
    api
      .getMatch(featuredId)
      .then((res) => {
        if (res?.match) {
          setFeatured(res.match);
          setBalls([...(res.match.recentBalls || [])].reverse());
        }
      })
      .catch(() => {});
  }, [featuredId]);

  const { status: wsStatus, replayedCount } = useMatchSocket({
    matchId: featuredId,
    initialSeq: lastSeq,
    enabled: !loading && !error && Boolean(featured),
    onBall: handleBall,
    onCommentary: handleCommentary,
    onSync: handleSync
  });

  // Merge live featured state into the matches list so cards stay synced over WebSocket
  const syncedMatches = useMemo(() => {
    return matches.map((m) => (featured && m.matchId === featured.matchId ? { ...m, ...featured } : m));
  }, [matches, featured]);

  const counts = useMemo(() => {
    const res = { all: syncedMatches.length, live: 0, upcoming: 0, completed: 0 };
    for (const m of syncedMatches) {
      res[getMatchCategory(m)] += 1;
    }
    return res;
  }, [syncedMatches]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return syncedMatches.filter((m) => {
      const cat = getMatchCategory(m);
      if (activeTab !== 'all' && cat !== activeTab) return false;
      if (!q) return true;
      const [tA, tB] = parseTeams(m.title);
      const metaA = getTeamMeta(tA);
      const metaB = getTeamMeta(tB);
      const haystack = `${m.title || ''} ${tA} ${tB} ${metaA.code} ${metaB.code} ${m.venue || ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [syncedMatches, activeTab, searchQuery]);

  const groupedByDate = useMemo(() => {
    const groups = new Map();
    for (const m of filteredMatches) {
      const label = formatDateGroupLabel(m.startTime || m.updatedAt);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(m);
    }
    return Array.from(groups.entries());
  }, [filteredMatches]);

  const sc = featured?.scorecard || {};
  const [teamA, teamB] = featured ? parseTeams(featured.title) : ['India', 'Australia'];
  const battingTeam = sc.battingTeam || teamA;
  const bowlingTeam =
    String(battingTeam).toLowerCase() === String(teamA).toLowerCase() ? teamB : teamA;
  const battingMeta = getTeamMeta(battingTeam);
  const bowlingMeta = getTeamMeta(bowlingTeam);

  const activeInn = featured?.inningsData?.find((i) => i.innings === featured.innings);
  const inn1 = featured?.inningsData?.find((i) => i.innings === 1);
  const strikerStats = activeInn?.batters?.find((b) => b.name === sc.striker);
  const nonStrikerStats = activeInn?.batters?.find((b) => b.name === sc.nonStriker);
  const bowlerStats = activeInn?.bowlers?.find((bw) => bw.name === sc.currentBowler);

  const lastSixBalls = balls.slice(0, 6).reverse();
  const latestCommentary = balls.slice(0, 4);
  const runsNeeded = sc.target ? Math.max(0, sc.target - (sc.runs ?? 0)) : null;

  const isDisconnected = wsStatus === 'offline' || wsStatus === 'reconnecting';
  const showSingleFeatured = !loading && !error && syncedMatches.length === 1 && filteredMatches.length === 1;

  const tabs = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'live', label: 'Live', count: counts.live },
    { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
    { id: 'completed', label: 'Completed', count: counts.completed }
  ];

  const emptyTabMessages = {
    all: 'No matches are currently available from the server.',
    live: 'No live matches are running at the moment.',
    upcoming: 'No upcoming fixtures are scheduled. Only the live simulated match is currently active.',
    completed: 'No completed matches are listed right now.'
  };

  return (
    <div className="min-h-screen bg-[#F1F5FF] text-[#111D48] flex flex-col overflow-x-hidden">
      <Navbar wsStatus={wsStatus} replayedCount={replayedCount} />

      <main id="main-content" className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-5 py-5 pb-24 md:pb-10 space-y-5">
        {/* 1. COMPACT STADIUM BANNER */}
        <header className="relative overflow-hidden rounded-[16px] bg-[#0B1220] text-white shadow-surface">
          <MediaImage
            src="/images/stadiums/wankhede-night.webp"
            alt="Floodlit cricket stadium at night"
            width={1400}
            height={360}
            priority
            className="absolute inset-0 w-full h-full object-cover opacity-40"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#080F26]/95 via-[#0B1538]/85 to-[#111D48]/90"
            aria-hidden="true"
          />
          <div className="relative z-10 px-5 py-5 sm:px-7 sm:py-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EF233C] text-white text-[10px] font-bold uppercase tracking-wider">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  LIVE
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#FBBF24]">
                  Match Centre · Simulated T20
                </span>
              </div>
              <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-white">
                Matches
              </h1>
            </div>

            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold ${
                  wsStatus === 'live'
                    ? 'bg-emerald-950/70 border-emerald-400/40 text-emerald-200'
                    : wsStatus === 'reconnecting' || wsStatus === 'connecting'
                    ? 'bg-amber-950/70 border-amber-400/40 text-amber-200'
                    : 'bg-red-950/70 border-red-400/40 text-red-200'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    wsStatus === 'live'
                      ? 'bg-[#10B981]'
                      : wsStatus === 'reconnecting' || wsStatus === 'connecting'
                      ? 'bg-[#FBBF24]'
                      : 'bg-[#EF4444]'
                  }`}
                  aria-hidden="true"
                />
                {wsStatus === 'live'
                  ? 'Live'
                  : wsStatus === 'reconnecting'
                  ? 'Reconnecting'
                  : wsStatus === 'connecting'
                  ? 'Connecting'
                  : 'Offline'}
              </span>
              <button
                type="button"
                onClick={loadMatches}
                aria-label="Refresh matches"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/25 bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Refresh</span>
              </button>
            </div>
          </div>
        </header>

        {/* Disconnected / Reconnecting Banner */}
        {isDisconnected && !loading && !error ? (
          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-amber-900"
          >
            <span className="inline-flex items-center gap-2 font-semibold">
              <WifiOff className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              {wsStatus === 'offline'
                ? 'You are offline. Live deliveries will replay automatically once reconnected.'
                : 'Reconnecting to live stream — missed deliveries will replay in order.'}
            </span>
          </div>
        ) : null}

        {/* 2 & 3. TABS + SEARCH BY TEAM */}
        <section
          aria-label="Filter and search matches"
          className="rounded-[16px] bg-white border border-[#DCE4F2] shadow-surface p-3 sm:p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
        >
          <div
            role="tablist"
            aria-label="Match status filter"
            className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 no-scrollbar"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF] focus-visible:ring-offset-2 ${
                    selected
                      ? 'bg-[#111D48] text-white shadow-sm'
                      : 'bg-[#F8FAFF] text-[#334155] border border-[#DCE4F2] hover:border-[#007BFF] hover:text-[#111D48]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                      selected ? 'bg-white/20 text-white' : 'bg-[#E2E8F0] text-[#111D48]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <label htmlFor="team-search" className="sr-only">
              Search by team
            </label>
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="team-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by team (IND, AUS)..."
              className="min-h-[44px] w-full pl-10 pr-10 py-2 rounded-full border border-[#DCE4F2] bg-[#F8FAFF] text-sm text-[#111D48] placeholder:text-[#64748B] focus:bg-white focus:border-[#007BFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear team search"
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-full text-[#64748B] hover:text-[#111D48] hover:bg-slate-200/70 absolute right-1.5 top-1/2 -translate-y-1/2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </section>

        {/* Loading Skeleton Cards */}
        {loading ? (
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
            aria-busy="true"
            aria-label="Loading matches"
          >
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="rounded-[16px] bg-white border border-[#DCE4F2] p-5 space-y-4 animate-pulse motion-reduce:animate-none"
              >
                <div className="flex justify-between">
                  <div className="h-5 w-28 rounded-full bg-slate-200" />
                  <div className="h-5 w-16 rounded-full bg-slate-200" />
                </div>
                <div className="space-y-3">
                  <div className="h-8 w-3/4 rounded bg-slate-200" />
                  <div className="h-8 w-2/3 rounded bg-slate-200" />
                </div>
                <div className="h-11 w-full rounded-full bg-slate-200" />
              </div>
            ))}
          </div>
        ) : error ? (
          /* Error with Retry */
          <div
            role="alert"
            className="rounded-[16px] border border-red-200 bg-white p-10 text-center space-y-3 shadow-surface"
          >
            <AlertCircle className="w-9 h-9 text-[#EF233C] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#111D48]">Unable to load matches</h2>
            <p className="text-xs text-[#334155] max-w-md mx-auto">{error}</p>
            <button
              type="button"
              onClick={loadMatches}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#007BFF] hover:bg-blue-700 text-white text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF] focus-visible:ring-offset-2"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : filteredMatches.length === 0 ? (
          /* Empty Search Results OR Empty Tab State */
          <div className="rounded-[16px] border border-[#DCE4F2] bg-white p-8 sm:p-10 text-center space-y-3 shadow-surface">
            <MediaImage
              src="/images/illustrations/unavailable-match.svg"
              alt="No matching fixtures"
              width={120}
              height={96}
              className="w-28 h-22 mx-auto rounded-xl border border-[#DCE4F2]"
            />
            <h2 className="font-display text-xl font-bold text-[#111D48]">
              {searchQuery.trim() ? `No matches found for "${searchQuery.trim()}"` : `No ${activeTab === 'all' ? '' : activeTab + ' '}matches`}
            </h2>
            <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto">
              {searchQuery.trim()
                ? 'Try searching for India, Australia, IND, or AUS, or clear your search filter.'
                : emptyTabMessages[activeTab]}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {searchQuery.trim() ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111D48] text-white text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
                >
                  Clear search
                </button>
              ) : null}
              {activeTab !== 'all' ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('all')}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#007BFF] hover:bg-blue-700 text-white text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
                >
                  View all matches ({counts.all})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={loadMatches}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111D48] text-white text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Refresh
                </button>
              )}
            </div>
          </div>
        ) : showSingleFeatured ? (
          /* SINGLE SIMULATED MATCH: Large Featured Card + Live Match Details */
          <>
            {/* Innings Break / Match Finished Banners */}
            {matchFinishedMsg ? (
              <div
                role="status"
                className="rounded-xl border border-[#FFB800] bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#111D48]"
              >
                <span className="font-bold flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#FFB800]" aria-hidden="true" />
                  Match Finished: {matchFinishedMsg}
                </span>
                <span className="text-[11px] font-medium text-[#334155]">
                  Next simulated cycle starting automatically
                </span>
              </div>
            ) : inningsBreak ? (
              <div
                role="status"
                className="rounded-xl border border-[#007BFF]/40 bg-blue-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#111D48]"
              >
                <span className="font-bold flex items-center gap-2">
                  <Radio className="w-4 h-4 text-[#007BFF]" aria-hidden="true" />
                  Innings Break — Target {sc.target ?? 'TBD'}
                </span>
                <span className="text-[11px] font-medium text-[#334155]">Second innings starting shortly</span>
              </div>
            ) : null}

            {groupedByDate.map(([dateLabel, dateMatches]) => {
              const m = dateMatches[0];
              const category = getMatchCategory(m);
              return (
                <section key={dateLabel} aria-label={dateLabel} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#475569]">
                      <Calendar className="w-3.5 h-3.5 text-[#007BFF]" aria-hidden="true" />
                      {dateLabel}
                    </h2>
                    <span className="text-[11px] font-semibold text-[#64748B]">1 Simulated Match</span>
                  </div>

                  {/* Large Featured Match Card */}
                  <article className="relative overflow-hidden rounded-[16px] bg-gradient-to-br from-[#0B1220] via-[#121D3D] to-[#1A2952] text-white shadow-surface border border-[#24345A]">
                    <MediaImage
                      src="/images/stadiums/stadium-crowd.webp"
                      alt="Cricket stadium crowd under floodlights"
                      width={1200}
                      height={500}
                      className="absolute inset-0 w-full h-full object-cover opacity-20"
                    />
                    <div
                      className="absolute inset-0 bg-gradient-to-r from-[#0B1220]/95 via-[#0B1220]/80 to-[#0B1220]/90"
                      aria-hidden="true"
                    />

                    <div className="relative z-10 p-5 sm:p-7 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EF4444] text-white text-[10px] font-bold uppercase tracking-wider">
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none"
                              aria-hidden="true"
                            />
                            {category === 'completed' ? 'COMPLETED' : category === 'upcoming' ? 'UPCOMING' : 'LIVE'}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-bold uppercase tracking-wider">
                            {m.format || 'T20'} · Simulated Match
                          </span>
                          <span className="text-xs text-slate-300 inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                            {m.venue || 'Wankhede Stadium, Mumbai'}
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-slate-300">
                          Innings {featured.innings} of 2
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                        {/* Batting Team & Score */}
                        <div className="md:col-span-7 flex items-center gap-4">
                          <TeamFlag
                            teamName={battingTeam}
                            size="lg"
                            className="ring-2 ring-white/25 shrink-0"
                          />
                          <div>
                            <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
                              {battingMeta.name} ({battingMeta.code}) · Batting
                            </div>
                            <div className="flex items-baseline gap-2.5 flex-wrap">
                              <span
                                className="font-display font-extrabold text-5xl sm:text-6xl tracking-tight tabular-nums text-white"
                                aria-live="polite"
                              >
                                {sc.runs ?? 0}/{sc.wickets ?? 0}
                              </span>
                              <span className="font-display text-xl sm:text-2xl font-bold text-[#FBBF24] tabular-nums">
                                ({sc.oversDisplay || '0.0'} ov)
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200 mt-1 tabular-nums">
                              <span>
                                CRR: <strong className="text-white">{Number(sc.runRate || 0).toFixed(2)}</strong>
                              </span>
                              {sc.requiredRunRate != null ? (
                                <span>
                                  RRR:{' '}
                                  <strong className="text-[#FBBF24]">
                                    {Number(sc.requiredRunRate).toFixed(2)}
                                  </strong>
                                </span>
                              ) : null}
                              {sc.target ? (
                                <span>
                                  Target: <strong className="text-white">{sc.target}</strong>
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        {/* Bowling Team & Situation + CTAs */}
                        <div className="md:col-span-5 flex flex-col items-start md:items-end gap-3">
                          <div className="flex items-center gap-2.5 bg-white/10 border border-white/15 rounded-xl px-3.5 py-2.5 w-full md:w-auto">
                            <TeamFlag teamName={bowlingTeam} size="sm" />
                            <div className="text-xs">
                              <div className="font-bold text-white">{bowlingMeta.code}</div>
                              <div className="text-slate-300">
                                {inn1 && featured.innings === 2
                                  ? `${inn1.battingTeam}: ${inn1.runs}/${inn1.wickets}${
                                      formatOversFallback(inn1) ? ` (${formatOversFallback(inn1)})` : ''
                                    }`
                                  : 'Yet to bat'}
                              </div>
                            </div>
                          </div>

                          <p className="text-xs font-semibold text-[#FBBF24] md:text-right">
                            {featured.lastResult
                              ? featured.lastResult
                              : sc.target && runsNeeded !== null
                              ? `${battingMeta.code} need ${runsNeeded} run${runsNeeded === 1 ? '' : 's'} to win`
                              : `${battingMeta.name} batting in 1st innings`}
                          </p>

                          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto md:justify-end">
                            <Link
                              to={`/matches/${featuredId}`}
                              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FFD600] to-[#FF9800] text-[#111D48] text-xs sm:text-sm font-extrabold shadow-md hover:brightness-105 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD600]"
                            >
                              Watch live
                              <ArrowRight className="w-4 h-4" aria-hidden="true" />
                            </Link>
                            <Link
                              to="/predictions"
                              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border border-white/30 bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                            >
                              <Trophy className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                              Predict Over
                            </Link>
                            <Link
                              to={`/matches/${featuredId}?tab=chat`}
                              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border border-white/30 bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-pink-300" aria-hidden="true" />
                              Fan Chat
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                </section>
              );
            })}

            {/* Current Batters, Current Bowler, Last 6 Balls & Latest Commentary */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <section className="lg:col-span-7 rounded-[16px] bg-white border border-[#DCE4F2] shadow-surface p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-lg text-[#111D48]">On the Pitch</h2>
                  <span className="text-[11px] font-semibold text-[#64748B]">Live match state</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { name: sc.striker, stats: strikerStats, role: 'Striker', active: true },
                    { name: sc.nonStriker, stats: nonStrikerStats, role: 'Non-Striker', active: false }
                  ].map((b) => (
                    <div
                      key={b.role}
                      className={`rounded-xl border p-3 flex items-center gap-3 ${
                        b.active ? 'border-[#007BFF]/40 bg-blue-50/50' : 'border-[#DCE4F2] bg-[#F8FAFF]'
                      }`}
                    >
                      <PlayerPortrait name={b.name} team={battingTeam} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#111D48] truncate">
                            {b.name || 'Batter'}
                            {b.active ? '*' : ''}
                          </span>
                          <span className="text-[10px] font-bold uppercase text-[#007BFF]">{b.role}</span>
                        </div>
                        <div className="flex items-baseline gap-2 mt-0.5 tabular-nums">
                          <span className="font-display text-2xl font-extrabold text-[#111D48]">
                            {b.stats?.runs ?? 0}
                          </span>
                          <span className="text-xs text-[#475569]">({b.stats?.balls ?? 0})</span>
                          <span className="text-[11px] font-semibold text-[#475569]">
                            SR {Number(b.stats?.strikeRate || 0).toFixed(1)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-[#DCE4F2] bg-[#F8FAFF] p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <PlayerPortrait name={sc.currentBowler} team={bowlingTeam} size="md" />
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        Current Bowler
                      </div>
                      <div className="text-sm font-bold text-[#111D48]">{sc.currentBowler || 'Bowler'}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs tabular-nums">
                    <div>
                      <span className="text-[#64748B]">Figures </span>
                      <strong className="font-display text-lg text-[#111D48]">
                        {bowlerStats?.wickets ?? 0}/{bowlerStats?.runs ?? 0}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#64748B]">Overs </span>
                      <strong className="text-[#111D48]">{bowlerStats?.oversDisplay || '0.0'}</strong>
                    </div>
                    <div>
                      <span className="text-[#64748B]">Econ </span>
                      <strong className="text-[#111D48]">
                        {Number(bowlerStats?.economy || 0).toFixed(2)}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="pt-1 border-t border-[#DCE4F2] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#111D48]">Last 6 Balls</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {lastSixBalls.length === 0 ? (
                      <span className="text-xs text-[#64748B]">Waiting for deliveries...</span>
                    ) : (
                      lastSixBalls.map((b) => {
                        const label = getBallLabel(b);
                        const cls = outcomeBadgeStyle(label);
                        return (
                          <span
                            key={b.seq}
                            title={`${b.over}.${b.legalBallNumberInOver}: ${b.batter} - ${label}`}
                            className={`w-8 h-8 rounded-full border inline-flex items-center justify-center text-xs font-extrabold tabular-nums shadow-sm ${cls}`}
                          >
                            {label}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              </section>

              <section className="lg:col-span-5 rounded-[16px] bg-white border border-[#DCE4F2] shadow-surface p-4 sm:p-5 flex flex-col justify-between gap-3">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-lg text-[#111D48] inline-flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#7B16C9]" aria-hidden="true" />
                      Latest Commentary
                    </h2>
                    <Link
                      to={`/matches/${featuredId}`}
                      className="text-xs font-bold text-[#007BFF] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF] rounded"
                    >
                      Full feed →
                    </Link>
                  </div>

                  {latestCommentary.length === 0 ? (
                    <p className="text-xs text-[#475569] py-6 text-center">
                      No deliveries recorded yet. Live commentary will appear automatically.
                    </p>
                  ) : (
                    <ul className="space-y-2.5">
                      {latestCommentary.map((ball) => {
                        const label = getBallLabel(ball);
                        const cls = outcomeBadgeStyle(label);
                        return (
                          <li
                            key={ball.seq}
                            className="rounded-xl border border-[#DCE4F2] bg-[#F8FAFF] p-3 flex items-start gap-2.5"
                          >
                            <span
                              className={`w-7 h-7 rounded-full border shrink-0 inline-flex items-center justify-center text-[11px] font-extrabold tabular-nums ${cls}`}
                            >
                              {label}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#475569]">
                                <span className="tabular-nums">
                                  Over {ball.over}.{ball.legalBallNumberInOver}
                                </span>
                                <span className="truncate">
                                  {ball.bowler} to {ball.batter}
                                </span>
                              </div>
                              <p className="text-xs text-[#111D48] mt-0.5 leading-relaxed">
                                {ball.aiCommentary ||
                                  `${ball.bowler} to ${ball.batter}, ${
                                    ball.isWicket
                                      ? `WICKET (${ball.dismissalType || 'out'})`
                                      : `${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'}`
                                  }.`}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <Link
                  to={`/matches/${featuredId}`}
                  className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#111D48] hover:bg-[#1a2b66] text-white text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
                >
                  Open Full Match Centre
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </section>
            </div>
          </>
        ) : (
          /* MULTI-MATCH GRID GROUPED BY DATE (3-col desktop, 2-col tablet, 1-col mobile) */
          <div className="space-y-6">
            {groupedByDate.map(([dateLabel, dateMatches]) => (
              <section key={dateLabel} aria-label={dateLabel} className="space-y-3">
                <h2 className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#475569]">
                  <Calendar className="w-3.5 h-3.5 text-[#007BFF]" aria-hidden="true" />
                  {dateLabel}
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {dateMatches.map((m) => {
                    const category = getMatchCategory(m);
                    const [tA, tB] = parseTeams(m.title);
                    const metaA = getTeamMeta(tA);
                    const metaB = getTeamMeta(tB);
                    const mSc = m.scorecard || {};
                    const innOne = m.inningsData?.find((i) => i.innings === 1);
                    const innTwo = m.inningsData?.find((i) => i.innings === 2);

                    const ctaLabel =
                      category === 'completed'
                        ? 'View scorecard'
                        : category === 'upcoming'
                        ? 'View details'
                        : 'Watch live';

                    return (
                      <article
                        key={m.matchId}
                        className="rounded-[16px] bg-white border border-[#DCE4F2] shadow-surface p-5 flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:shadow-lg transition motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                      >
                        <div className="space-y-3">
                          {/* Format / Series & Status Badge */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] truncate">
                              {m.format || 'T20'} {m.isSimulated ? '· Simulated' : ''}
                            </span>
                            {category === 'live' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EF4444] text-white text-[10px] font-bold uppercase tracking-wider">
                                <span
                                  className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none"
                                  aria-hidden="true"
                                />
                                LIVE
                              </span>
                            ) : category === 'upcoming' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[#007BFF] text-[10px] font-bold uppercase tracking-wider">
                                <Clock className="w-3 h-3" aria-hidden="true" />
                                UPCOMING
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold uppercase tracking-wider">
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                COMPLETED
                              </span>
                            )}
                          </div>

                          {/* Teams & Scores */}
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <TeamFlag teamName={tA} size="sm" />
                                <span className="font-bold text-sm text-[#111D48] truncate">{metaA.code}</span>
                              </div>
                              {category === 'live' &&
                              String(mSc.battingTeam || tA).toLowerCase() === String(tA).toLowerCase() ? (
                                <span className="font-display font-extrabold text-2xl tabular-nums text-[#111D48]">
                                  {mSc.runs ?? 0}/{mSc.wickets ?? 0}{' '}
                                  <span className="text-xs font-bold text-[#64748B]">
                                    ({mSc.oversDisplay || '0.0'})
                                  </span>
                                </span>
                              ) : innOne ? (
                                <span className="font-display font-extrabold text-xl tabular-nums text-[#111D48]">
                                  {innOne.runs}/{innOne.wickets}{' '}
                                  {formatOversFallback(innOne) ? (
                                    <span className="text-xs font-bold text-[#64748B]">
                                      ({formatOversFallback(innOne)})
                                    </span>
                                  ) : null}
                                </span>
                              ) : (
                                <span className="text-xs font-semibold text-[#64748B]">—</span>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <TeamFlag teamName={tB} size="sm" />
                                <span className="font-bold text-sm text-[#111D48] truncate">{metaB.code}</span>
                              </div>
                              {category === 'live' &&
                              String(mSc.battingTeam || '').toLowerCase() === String(tB).toLowerCase() ? (
                                <span className="font-display font-extrabold text-2xl tabular-nums text-[#111D48]">
                                  {mSc.runs ?? 0}/{mSc.wickets ?? 0}{' '}
                                  <span className="text-xs font-bold text-[#64748B]">
                                    ({mSc.oversDisplay || '0.0'})
                                  </span>
                                </span>
                              ) : innTwo ? (
                                <span className="font-display font-extrabold text-xl tabular-nums text-[#111D48]">
                                  {innTwo.runs}/{innTwo.wickets}{' '}
                                  {formatOversFallback(innTwo) ? (
                                    <span className="text-xs font-bold text-[#64748B]">
                                      ({formatOversFallback(innTwo)})
                                    </span>
                                  ) : null}
                                </span>
                              ) : (
                                <span className="text-xs font-semibold text-[#64748B]">
                                  {category === 'upcoming' ? formatLocalTime(m.startTime) : 'Yet to bat'}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Venue / Result Line */}
                          {category === 'completed' && m.lastResult ? (
                            <p className="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                              {m.lastResult}
                            </p>
                          ) : (
                            <p className="text-xs text-[#64748B] flex items-center gap-1.5 truncate">
                              <MapPin className="w-3.5 h-3.5 shrink-0 text-[#007BFF]" aria-hidden="true" />
                              <span className="truncate">{m.venue || 'Wankhede Stadium, Mumbai'}</span>
                            </p>
                          )}
                        </div>

                        <Link
                          to={`/matches/${m.matchId}`}
                          className={`min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF] focus-visible:ring-offset-2 ${
                            category === 'live'
                              ? 'bg-gradient-to-r from-[#FFD600] to-[#FF9800] text-[#111D48]'
                              : 'bg-[#111D48] hover:bg-[#1a2b66] text-white'
                          }`}
                        >
                          {ctaLabel}
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
