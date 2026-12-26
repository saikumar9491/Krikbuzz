import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, MapPin, RefreshCw, WifiOff } from 'lucide-react';
import { api } from '../api/client.js';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { TeamFlag } from '../components/CricketAssets.jsx';
import { getTeamMeta, parseTeams } from '../utils/format.js';

function isLiveMatch(match) {
  const status = String(match?.status || 'live').toLowerCase();
  return status === 'live' || status === 'innings_break';
}

export function LiveMatchesPage() {
  const [matches, setMatches] = useState([]);
  const [featured, setFeatured] = useState(null);
  const [lastSeq, setLastSeq] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadMatches = useCallback(async () => {
    setError(null);
    try {
      const listRes = await api.listMatches();
      const list = Array.isArray(listRes?.matches) ? listRes.matches : [];
      setMatches(list);

      const primary = list.find((m) => isLiveMatch(m) && m.matchId === 'demo') || list.find(isLiveMatch) || null;
      if (!primary) {
        setFeatured(null);
        return;
      }

      const detailRes = await api.getMatch(primary.matchId);
      if (detailRes?.match) {
        setFeatured(detailRes.match);
        setLastSeq(detailRes.match.lastSeq || 0);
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
          scorecard: msg.scorecard || incoming.snapshot || prev.scorecard
        };
      });

      if (!msg.replayed && (needsRefresh || incoming.inningsEnded || incoming.matchEnded)) {
        api
          .getMatch(featuredId)
          .then((res) => {
            if (res?.match) setFeatured(res.match);
          })
          .catch(() => {});
      }
    },
    [featuredId]
  );

  const handleSync = useCallback(() => {
    api
      .getMatch(featuredId)
      .then((res) => {
        if (res?.match) setFeatured(res.match);
      })
      .catch(() => {});
  }, [featuredId]);

  const { status: wsStatus, replayedCount } = useMatchSocket({
    matchId: featuredId,
    initialSeq: lastSeq,
    enabled: !loading && !error && Boolean(featured),
    onBall: handleBall,
    onSync: handleSync
  });

  const liveMatches = useMemo(() => {
    return matches
      .map((m) => (featured && m.matchId === featured.matchId ? { ...m, ...featured } : m))
      .filter(isLiveMatch);
  }, [matches, featured]);

  const isDisconnected = wsStatus === 'offline' || wsStatus === 'reconnecting';

  const renderMatchCard = (m, isSingleWide = false) => {
    const sc = m.scorecard || {};
    const [teamA, teamB] = parseTeams(m.title);
    const battingTeam = sc.battingTeam || teamA;
    const bowlingTeam =
      String(battingTeam).toLowerCase() === String(teamA).toLowerCase() ? teamB : teamA;
    const battingMeta = getTeamMeta(battingTeam);
    const bowlingMeta = getTeamMeta(bowlingTeam);
    const inn1 = m.inningsData?.find((i) => i.innings === 1);
    const runsNeeded = sc.target ? Math.max(0, sc.target - (sc.runs ?? 0)) : null;
    const oversDisplay = sc.overs || sc.oversDisplay || '0.0';

    const statusLine =
      String(m.status || '').toLowerCase() === 'innings_break'
        ? `Innings Break — Target ${sc.target ?? 'TBD'}`
        : sc.target && runsNeeded !== null
        ? `${battingMeta.code} need ${runsNeeded} run${runsNeeded === 1 ? '' : 's'} to win`
        : `${battingMeta.name} batting in 1st innings`;

    return (
      <article
        key={m.matchId}
        className={`rounded-[16px] bg-white border border-[#DCE4F2] shadow-surface p-5 sm:p-6 flex flex-col justify-between gap-5 ${
          isSingleWide ? '' : 'h-full'
        }`}
      >
        <div className="space-y-4">
          {/* Top metadata row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EF233C] text-white text-[10px] font-bold uppercase tracking-wider">
                <span
                  className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none"
                  aria-hidden="true"
                />
                LIVE
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                {m.format || 'T20'} {m.isSimulated !== false ? '· Simulated' : ''}
              </span>
            </div>

            <span className="text-xs text-[#64748B] inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#007BFF]" aria-hidden="true" />
              {m.venue || 'Wankhede Stadium, Mumbai'}
            </span>
          </div>

          {/* Teams & Scores */}
          <div
            className={
              isSingleWide
                ? 'grid grid-cols-1 md:grid-cols-12 gap-4 items-center'
                : 'space-y-3'
            }
          >
            <div className={isSingleWide ? 'md:col-span-7 space-y-3' : 'space-y-3'}>
              {/* Batting team */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <TeamFlag teamName={battingTeam} size={isSingleWide ? 'lg' : 'md'} />
                  <div className="min-w-0">
                    <span className="font-display font-bold text-base sm:text-lg text-[#111D48] block truncate">
                      {battingMeta.name} ({battingMeta.code})
                    </span>
                    <span className="text-[11px] font-semibold text-[#007BFF]">Batting</span>
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span
                    className={`font-display font-extrabold text-[#111D48] ${
                      isSingleWide ? 'text-4xl sm:text-5xl' : 'text-3xl'
                    }`}
                  >
                    {sc.runs ?? 0}/{sc.wickets ?? 0}
                  </span>
                  <span className="ml-1.5 font-display font-bold text-sm sm:text-base text-[#64748B]">
                    ({oversDisplay} ov)
                  </span>
                </div>
              </div>

              {/* Bowling / other team */}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#DCE4F2]">
                <div className="flex items-center gap-3 min-w-0">
                  <TeamFlag teamName={bowlingTeam} size={isSingleWide ? 'md' : 'sm'} />
                  <span className="font-display font-semibold text-sm sm:text-base text-[#334155] truncate">
                    {bowlingMeta.name} ({bowlingMeta.code})
                  </span>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-[#475569] tabular-nums shrink-0">
                  {inn1 && m.innings === 2
                    ? `${inn1.runs}/${inn1.wickets} (${inn1.overs || `${Math.floor((inn1.legalBalls ?? 0) / 6)}.${(inn1.legalBalls ?? 0) % 6}`} ov)`
                    : 'Yet to bat'}
                </span>
              </div>
            </div>

            {/* Chase / Status line + Watch live CTA */}
            <div
              className={
                isSingleWide
                  ? 'md:col-span-5 flex flex-col items-start md:items-end justify-center gap-3 md:border-l md:border-[#DCE4F2] md:pl-6'
                  : 'pt-2 space-y-3'
              }
            >
              <p className="text-xs sm:text-sm font-bold text-[#111D48] md:text-right">
                {statusLine}
              </p>

              <Link
                to={`/matches/${m.matchId}`}
                className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FFD600] to-[#FF9800] text-[#111D48] text-xs sm:text-sm font-extrabold shadow-sm hover:brightness-105 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF] ${
                  isSingleWide ? 'w-full md:w-auto' : 'w-full'
                }`}
              >
                Watch live
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-[#F1F5FF] text-[#111D48] flex flex-col overflow-x-hidden">
      <Navbar wsStatus={wsStatus} replayedCount={replayedCount} />

      <main id="main-content" className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-5 py-5 pb-24 md:pb-10 space-y-4">
        {/* Small "Live Matches" title bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111D48] tracking-tight">
              Live Matches
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EF233C] text-white text-[10px] font-bold uppercase tracking-wider">
              <span
                className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none"
                aria-hidden="true"
              />
              LIVE
            </span>
          </div>

          <button
            type="button"
            onClick={loadMatches}
            aria-label="Refresh live matches"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#DCE4F2] bg-white hover:border-[#007BFF] text-xs font-semibold text-[#111D48] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </header>

        {isDisconnected && !loading && !error ? (
          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 flex items-center gap-2 font-semibold"
          >
            <WifiOff className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span>
              {wsStatus === 'offline'
                ? 'Offline — scores will resync automatically once reconnected.'
                : 'Reconnecting to live stream…'}
            </span>
          </div>
        ) : null}

        {loading ? (
          <div className="h-52 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none" aria-busy="true" aria-label="Loading live matches" />
        ) : error ? (
          <div
            role="alert"
            className="rounded-[16px] border border-red-200 bg-white p-10 text-center space-y-3 shadow-surface"
          >
            <AlertCircle className="w-9 h-9 text-[#EF233C] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#111D48]">Unable to load live matches</h2>
            <p className="text-xs text-[#475569] max-w-md mx-auto">{error}</p>
            <button
              type="button"
              onClick={loadMatches}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#007BFF] hover:bg-blue-700 text-white text-xs font-bold transition"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : liveMatches.length === 0 ? (
          <div className="rounded-[16px] border border-[#DCE4F2] bg-white p-10 text-center space-y-3 shadow-surface">
            <h2 className="font-display text-xl font-bold text-[#111D48]">No live matches right now</h2>
            <p className="text-xs text-[#475569]">Check back shortly or refresh to check for active matches.</p>
            <button
              type="button"
              onClick={loadMatches}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111D48] text-white text-xs font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh
            </button>
          </div>
        ) : liveMatches.length === 1 ? (
          renderMatchCard(liveMatches[0], true)
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {liveMatches.map((m) => renderMatchCard(m, false))}
          </div>
        )}
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
