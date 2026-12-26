import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  MapPin,
  MessageSquare,
  Radio,
  RefreshCw,
  Sparkles,
  Trophy,
  WifiOff
} from 'lucide-react';
import { api } from '../api/client.js';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { ConnectionBadge } from '../components/ConnectionBadge.jsx';
import { MediaImage, PlayerPortrait, TeamFlag } from '../components/CricketAssets.jsx';
import { getTeamMeta, outcomeBadgeStyle, parseTeams } from '../utils/format.js';

export function LiveMatchesPage() {
  const [matches, setMatches] = useState([]);
  const [featured, setFeatured] = useState(null);
  const [balls, setBalls] = useState([]);
  const [lastSeq, setLastSeq] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [inningsBreak, setInningsBreak] = useState(false);
  const [matchFinishedMsg, setMatchFinishedMsg] = useState(null);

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
        (needsRefresh || incoming.isWicket || incoming.legalBallNumberInOver === 6 || incoming.inningsEnded || incoming.matchEnded)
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

  return (
    <div className="min-h-screen bg-[#F1F5FF] text-[#111D48] flex flex-col overflow-x-hidden">
      <Navbar wsStatus={wsStatus} replayedCount={replayedCount} />

      <main id="main-content" className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-5 py-5 pb-24 md:pb-10 space-y-4">
        {/* 1. COMPACT PAGE HEADER */}
        <header className="rounded-[14px] bg-white border border-[#DCE4F2] shadow-surface px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EF233C] text-white text-[10px] font-bold uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none" aria-hidden="true" />
              LIVE
            </span>
            <h1 className="font-display font-bold text-xl sm:text-2xl text-[#111D48] tracking-tight">
              Live Matches
            </h1>
            <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-bold uppercase tracking-wider">
              Simulated Match
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold ${
                wsStatus === 'live'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : wsStatus === 'reconnecting' || wsStatus === 'connecting'
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  wsStatus === 'live'
                    ? 'bg-[#00BFA6]'
                    : wsStatus === 'reconnecting' || wsStatus === 'connecting'
                    ? 'bg-[#FFB800]'
                    : 'bg-[#EF233C]'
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
              aria-label="Refresh live match state"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#DCE4F2] bg-[#F8FAFF] hover:border-[#007BFF] text-xs font-semibold text-[#111D48] transition"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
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

        {/* Loading Skeleton */}
        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading live matches">
            <div className="h-56 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 h-52 rounded-[14px] bg-white border border-[#DCE4F2] animate-pulse" />
              <div className="lg:col-span-5 h-52 rounded-[14px] bg-white border border-[#DCE4F2] animate-pulse" />
            </div>
          </div>
        ) : error ? (
          /* Error with Retry */
          <div
            role="alert"
            className="rounded-[16px] border border-red-200 bg-white p-10 text-center space-y-3 shadow-surface"
          >
            <AlertCircle className="w-9 h-9 text-[#EF233C] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#111D48]">Unable to load live matches</h2>
            <p className="text-xs text-[#334155] max-w-md mx-auto">{error}</p>
            <button
              type="button"
              onClick={loadMatches}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#007BFF] hover:bg-blue-700 text-white text-xs font-bold transition"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : !featured || matches.length === 0 ? (
          /* No Live Match State */
          <div className="rounded-[16px] border border-[#DCE4F2] bg-white p-10 text-center space-y-3 shadow-surface">
            <MediaImage
              src="/images/illustrations/unavailable-match.svg"
              alt="No live match currently running"
              width={120}
              height={96}
              className="w-28 h-22 mx-auto rounded-xl border border-[#DCE4F2]"
            />
            <h2 className="font-display text-xl font-bold text-[#111D48]">No live match right now</h2>
            <p className="text-xs text-[#334155] max-w-md mx-auto">
              There are currently no active live matches returned by the server. Check back shortly or refresh.
            </p>
            <button
              type="button"
              onClick={loadMatches}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111D48] text-white text-xs font-bold transition"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Check again
            </button>
          </div>
        ) : (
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
                className="rounded-xl border border-blue-300 bg-blue-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#111D48]"
              >
                <span className="font-bold flex items-center gap-2">
                  <Radio className="w-4 h-4 text-[#007BFF]" aria-hidden="true" />
                  Innings Break — {inn1 ? `${inn1.battingTeam} posted ${inn1.runs}/${inn1.wickets}` : '2nd innings about to begin'}
                </span>
              </div>
            ) : null}

            {/* 2. FEATURED INDIA VS AUSTRALIA MATCH CARD */}
            <section
              aria-label="Featured live match"
              className="rounded-[16px] overflow-hidden border border-[#DCE4F2] bg-white shadow-broadcast"
            >
              {/* Stadium photographic banner header */}
              <div className="relative overflow-hidden bg-[#111D48] text-white">
                <MediaImage
                  src="/images/stadiums/wankhede-night.webp"
                  alt="Archival night photograph of Wankhede Stadium, Mumbai"
                  width={1400}
                  height={1050}
                  priority
                  className="absolute inset-0 w-full h-full object-cover opacity-30"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#111D48]/95 via-[#111D48]/85 to-[#1E2E6B]/85" />

                <div className="relative p-4 sm:p-6 space-y-4">
                  {/* Match Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EF233C] text-white text-[10px] font-bold uppercase tracking-wider">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                        {featured.status === 'live' ? 'LIVE' : featured.status?.toUpperCase()} • INNINGS {featured.innings}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/25 text-[#FFD600] text-[10px] font-bold uppercase tracking-wider">
                        {featured.format || 'T20'} • Simulated
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-slate-200 text-[11px]">
                      <MapPin className="w-3.5 h-3.5 text-[#FFB800]" aria-hidden="true" />
                      {featured.venue || 'Wankhede Stadium, Mumbai'}
                    </span>
                  </div>

                  {/* Teams & Large Score Row */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div className="md:col-span-7 flex items-center gap-4">
                      <TeamFlag teamName={battingTeam} size="xl" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-lg sm:text-xl text-white">
                            {battingMeta.code}
                          </span>
                          <span className="text-xs text-slate-200">{battingMeta.name}</span>
                          <span className="px-2 py-0.5 rounded bg-[#00BFA6]/20 border border-[#00BFA6]/50 text-[#6EE7B7] text-[10px] font-bold uppercase tracking-wider">
                            Batting
                          </span>
                        </div>

                        <div className="flex items-baseline gap-2.5 flex-wrap mt-1" aria-live="polite">
                          <span className="font-display text-5xl sm:text-6xl font-extrabold tabular-nums text-white leading-none">
                            {sc.runs ?? 0}/{sc.wickets ?? 0}
                          </span>
                          <span className="font-display text-xl sm:text-2xl font-semibold tabular-nums text-slate-200">
                            ({sc.overs ?? '0.0'} ov)
                          </span>
                        </div>

                        {/* CRR, Target, RRR & Match Situation */}
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                          <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 font-mono tabular-nums">
                            CRR: <strong className="text-[#FFD600]">{Number(sc.runRate ?? 0).toFixed(2)}</strong>
                          </span>
                          {sc.target ? (
                            <>
                              <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 font-mono tabular-nums">
                                Target: <strong className="text-white">{sc.target}</strong>
                              </span>
                              <span className="px-2.5 py-1 rounded-lg bg-[#007BFF]/30 border border-[#007BFF]/60 font-mono tabular-nums">
                                RRR: <strong className="text-white">{Number(sc.requiredRunRate ?? 0).toFixed(2)}</strong>
                              </span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {/* Bowling Side + Situation Box */}
                    <div className="md:col-span-5 rounded-xl bg-white/10 border border-white/15 p-3.5 space-y-2 backdrop-blur-sm">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <TeamFlag teamName={bowlingTeam} size="md" />
                          <div>
                            <p className="font-display font-bold text-sm text-white leading-none">
                              {bowlingMeta.code} • {bowlingMeta.name}
                            </p>
                            <p className="text-[11px] text-slate-200 mt-0.5">
                              {inn1 && featured.innings === 2
                                ? `1st Inn: ${inn1.runs}/${inn1.wickets} (${inn1.overs} ov)`
                                : 'Bowling & Fielding'}
                            </p>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs font-medium text-[#FFD600] pt-1.5 border-t border-white/15">
                        {featured.innings === 2 && runsNeeded !== null
                          ? runsNeeded === 0
                            ? `${battingMeta.name} have reached the target!`
                            : `${battingMeta.name} need ${runsNeeded} more ${runsNeeded === 1 ? 'run' : 'runs'} to win`
                          : featured.lastResult
                          ? `Previous cycle: ${featured.lastResult}`
                          : `1st innings in progress (${featured.oversPerInnings || 20} overs)`}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons Bar */}
              <div className="px-4 sm:px-6 py-3 bg-[#F8FAFF] border-t border-[#DCE4F2] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    to={`/matches/${featuredId}`}
                    style={{ background: 'linear-gradient(135deg, #FFD600, #FF9800)' }}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-[#111D48] font-display font-bold text-sm shadow-sm hover:brightness-105 transition"
                  >
                    Open Match Centre
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to={`/matches/${featuredId}?tab=predictions`}
                    style={{ background: 'linear-gradient(135deg, #009DFF, #0047D9)' }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-white font-display font-semibold text-xs shadow-sm hover:brightness-110 transition"
                  >
                    <Trophy className="w-3.5 h-3.5 text-[#FFD600]" aria-hidden="true" />
                    Predictions
                  </Link>
                  <Link
                    to={`/matches/${featuredId}?tab=chat`}
                    style={{ background: 'linear-gradient(135deg, #FF329B, #E60073)' }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-white font-display font-semibold text-xs shadow-sm hover:brightness-110 transition"
                  >
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    Fan Chat
                  </Link>
                </div>

                <span className="text-[11px] text-[#334155]">
                  Archival stadium photo • Wikimedia Commons
                </span>
              </div>
            </section>

            {/* 3. CURRENT BATTERS, CURRENT BOWLER, LAST 6 BALLS & LATEST COMMENTARY */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left 7 cols: Batters, Bowler & Last 6 Balls */}
              <div className="lg:col-span-7 space-y-4">
                <section
                  aria-label="Current batters and bowler"
                  className="rounded-[14px] bg-white border border-[#DCE4F2] shadow-surface overflow-hidden"
                >
                  <div className="px-4 py-3 bg-[#111D48] text-white flex items-center justify-between">
                    <h2 className="font-display font-bold text-base">At the Crease</h2>
                    <span className="text-[11px] text-slate-200">{battingMeta.code} vs {bowlingMeta.code}</span>
                  </div>

                  {/* Batters */}
                  <div className="divide-y divide-[#DCE4F2]">
                    {[
                      { label: 'Striker', name: sc.striker, stats: strikerStats, isStriker: true },
                      { label: 'Non-Striker', name: sc.nonStriker, stats: nonStrikerStats, isStriker: false }
                    ].map((b) => {
                      const sr =
                        b.stats && b.stats.balls > 0
                          ? ((b.stats.runs / b.stats.balls) * 100).toFixed(1)
                          : '0.0';
                      return (
                        <div key={b.label} className="px-4 py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <PlayerPortrait name={b.name} team={battingTeam} size="md" />
                            <div className="min-w-0">
                              <p className="font-semibold text-sm text-[#111D48] truncate">
                                {b.name || '—'}{' '}
                                {b.isStriker && b.name ? (
                                  <span className="text-[#00BFA6] font-bold" aria-label="On strike">*</span>
                                ) : null}
                              </p>
                              <p className="text-[11px] text-[#334155]">{b.label}</p>
                            </div>
                          </div>
                          <div className="flex items-baseline gap-4 shrink-0 tabular-nums">
                            <div className="text-right">
                              <span className="font-display font-bold text-xl text-[#111D48]">
                                {b.stats?.runs ?? 0}
                              </span>
                              <span className="text-xs text-[#334155] ml-1">({b.stats?.balls ?? 0})</span>
                            </div>
                            <span className="text-xs font-mono text-[#334155] w-16 text-right">
                              SR {sr}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Current Bowler */}
                  <div className="px-4 py-3 bg-[#F8FAFF] border-t border-[#DCE4F2] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerPortrait name={sc.currentBowler} team={bowlingTeam} size="md" />
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[#111D48] truncate">
                          {sc.currentBowler || '—'}
                        </p>
                        <p className="text-[11px] text-[#334155]">Current Bowler</p>
                      </div>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <p className="font-mono text-xs sm:text-sm font-bold text-[#111D48]">
                        {bowlerStats
                          ? `${bowlerStats.overs}-${bowlerStats.runsConceded}-${bowlerStats.wickets}`
                          : '0.0-0-0'}
                      </p>
                      <p className="text-[11px] text-[#334155]">
                        Econ: {bowlerStats ? Number(bowlerStats.economy ?? 0).toFixed(2) : '0.00'}
                      </p>
                    </div>
                  </div>
                </section>

                {/* Last 6 Balls */}
                <section
                  aria-label="Last 6 deliveries"
                  className="rounded-[14px] bg-white border border-[#DCE4F2] shadow-surface p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <span className="font-display font-bold text-sm text-[#111D48]">Last 6 Balls</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {lastSixBalls.length === 0 ? (
                      <span className="text-xs text-[#334155] italic">Waiting for deliveries…</span>
                    ) : (
                      lastSixBalls.map((b) => (
                        <span
                          key={b.seq}
                          title={`Over ${b.over - 1}.${b.legalBallNumberInOver || 1}: ${b.outcome}`}
                          className={`w-8 h-8 inline-flex items-center justify-center rounded-full border font-mono text-xs tabular-nums ${outcomeBadgeStyle(
                            b.outcome
                          )}`}
                        >
                          {b.outcome}
                        </span>
                      ))
                    )}
                  </div>
                </section>
              </div>

              {/* Right 5 cols: Short Latest Commentary (3-4 entries) */}
              <section
                aria-label="Latest commentary"
                className="lg:col-span-5 rounded-[14px] bg-white border border-[#DCE4F2] shadow-surface overflow-hidden"
              >
                <div
                  className="px-4 py-3 text-white flex items-center justify-between gap-2"
                  style={{ background: 'linear-gradient(135deg, #B517E8, #6517C9)' }}
                >
                  <h2 className="font-display font-bold text-base flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#FFD600]" aria-hidden="true" />
                    Latest Commentary
                  </h2>
                  <Link
                    to={`/matches/${featuredId}?tab=commentary`}
                    className="text-xs font-semibold text-white/90 hover:text-white inline-flex items-center gap-1"
                  >
                    Full Feed <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </Link>
                </div>

                {latestCommentary.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#334155]">
                    Commentary will appear as soon as the next delivery is bowled.
                  </div>
                ) : (
                  <ul className="divide-y divide-[#DCE4F2]">
                    {latestCommentary.map((b) => {
                      const isAi = b.commentarySource === 'ai' && Boolean(b.aiCommentary);
                      const text = isAi ? b.aiCommentary : b.commentary;
                      const overLabel = b.isLegal
                        ? `${b.over - 1}.${b.legalBallNumberInOver}`
                        : `${b.over - 1}.${Math.max(1, b.legalBallNumberInOver || 1)}`;
                      return (
                        <li key={b.seq} className="p-3.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-7 h-7 rounded-lg border font-mono text-[11px] inline-flex items-center justify-center shrink-0 ${outcomeBadgeStyle(
                                  b.outcome
                                )}`}
                              >
                                {b.outcome}
                              </span>
                              <span className="font-mono text-[11px] font-bold text-[#111D48] tabular-nums">
                                {overLabel}
                              </span>
                              <span className="text-xs font-semibold text-[#334155] truncate">
                                {b.bowler} to {b.batter}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] font-bold text-[#111D48] tabular-nums shrink-0">
                              {b.snapshot?.runs ?? 0}/{b.snapshot?.wickets ?? 0}
                            </span>
                          </div>
                          <p className="text-xs text-[#334155] leading-relaxed">{text}</p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
