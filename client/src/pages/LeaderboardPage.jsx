import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Info,
  LogIn,
  RefreshCw,
  Search,
  Sparkles,
  Trophy,
  WifiOff,
  X
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { MediaImage, UserAvatar } from '../components/CricketAssets.jsx';

export function LeaderboardPage() {
  const { user } = useAuth();
  const matchId = 'demo';

  const [entries, setEntries] = useState([]);
  const [lastSeq, setLastSeq] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [changedRanks, setChangedRanks] = useState(() => new Set());
  const prevRanksRef = useRef(new Map());

  const applyLeaderboardEntries = useCallback((nextList) => {
    const safeList = Array.isArray(nextList) ? nextList : [];
    const moved = new Set();
    const nextMap = new Map();
    for (const item of safeList) {
      nextMap.set(item.userId, item.rank);
      const oldRank = prevRanksRef.current.get(item.userId);
      if (oldRank !== undefined && oldRank !== item.rank) {
        moved.add(item.userId);
      }
    }
    prevRanksRef.current = nextMap;
    setEntries(safeList);
    if (moved.size > 0) {
      setChangedRanks(moved);
      setTimeout(() => setChangedRanks(new Set()), 1200);
    }
  }, []);

  const loadLeaderboard = useCallback(async () => {
    setError(null);
    try {
      const [lbRes, matchRes] = await Promise.all([
        api.getLeaderboard(matchId),
        api.getMatch(matchId)
      ]);
      applyLeaderboardEntries(lbRes?.leaderboard || []);
      if (matchRes?.match?.lastSeq) {
        setLastSeq(matchRes.match.lastSeq);
      }
    } catch (err) {
      setError(err.message || 'Unable to load leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [matchId, applyLeaderboardEntries]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  const handleLeaderboard = useCallback(
    (msg) => {
      if (Array.isArray(msg?.leaderboard)) {
        applyLeaderboardEntries(msg.leaderboard);
      }
    },
    [applyLeaderboardEntries]
  );

  const handleSync = useCallback(() => {
    api
      .getLeaderboard(matchId)
      .then((res) => {
        if (Array.isArray(res?.leaderboard)) {
          applyLeaderboardEntries(res.leaderboard);
        }
      })
      .catch(() => {});
  }, [matchId, applyLeaderboardEntries]);

  const { status: wsStatus, replayedCount } = useMatchSocket({
    matchId,
    initialSeq: lastSeq,
    enabled: !loading && !error,
    onLeaderboard: handleLeaderboard,
    onSync: handleSync
  });

  const myStanding = useMemo(() => {
    if (!user) return null;
    return entries.find((e) => e.userId === user.id) || null;
  }, [entries, user]);

  const showPodium = entries.length >= 3;
  const podiumEntries = showPodium ? [entries[1], entries[0], entries[2]] : [];
  const listStartIndex = showPodium ? 3 : 0;

  const showSearch = entries.length > 10;
  const filteredList = useMemo(() => {
    const base = entries.slice(listStartIndex);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return entries.filter((e) => String(e.name || '').toLowerCase().includes(q));
  }, [entries, listStartIndex, searchQuery]);

  const isDisconnected = wsStatus === 'offline' || wsStatus === 'reconnecting';

  return (
    <div className="min-h-screen bg-[#F1F5FF] text-[#111D48] flex flex-col overflow-x-hidden">
      <Navbar wsStatus={wsStatus} replayedCount={replayedCount} />

      <main id="main-content" className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-5 py-5 pb-24 md:pb-10 space-y-5">
        {/* 1. COMPACT STADIUM BANNER */}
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
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#FBBF24] tabular-nums">
                  {entries.length} {entries.length === 1 ? 'fan' : 'fans'} ranked
                </span>
              </div>
              <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-white">
                Leaderboard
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
                onClick={loadLeaderboard}
                aria-label="Refresh leaderboard"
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
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 flex items-center gap-2 font-semibold"
          >
            <WifiOff className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span>
              {wsStatus === 'offline'
                ? 'Offline — leaderboard will resync automatically when reconnected.'
                : 'Reconnecting — standings will resync automatically.'}
            </span>
          </div>
        ) : null}

        {/* 2. YOUR STANDING CARD */}
        <section
          aria-label="Your standing"
          className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-4 sm:p-5"
        >
          {!user ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2 className="font-display font-bold text-base text-[#111D48]">Your Standing</h2>
                <p className="text-xs text-[#475569]">
                  Sign in to predict over runs and track your live rank on the leaderboard.
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <Link
                  to="/login"
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#DCE4F2] bg-[#F8FAFF] hover:border-[#007BFF] text-xs font-bold text-[#111D48] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111D48] hover:bg-[#1a2b66] text-xs font-bold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
                >
                  Sign up
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <UserAvatar name={user.name} size="lg" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Your Standing
                  </div>
                  <div className="font-display font-bold text-lg text-[#111D48]">{user.name}</div>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 sm:gap-4 w-full sm:w-auto">
                {[
                  { label: 'Rank', value: myStanding ? `#${myStanding.rank}` : 'Unranked' },
                  { label: 'Points', value: `${myStanding?.points ?? 0}` },
                  { label: 'Exact', value: `${myStanding?.exactHits ?? 0}` },
                  { label: 'Adjacent', value: `${myStanding?.adjacentHits ?? 0}` }
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-[#DCE4F2] bg-[#F8FAFF] px-3 py-2 text-center tabular-nums"
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      {stat.label}
                    </div>
                    <div className="font-display font-extrabold text-base sm:text-lg text-[#111D48]">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Loading / Error / Empty States */}
        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading leaderboard">
            <div className="grid grid-cols-3 gap-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-36 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none"
                />
              ))}
            </div>
            <div className="h-64 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-[16px] border border-red-200 bg-white p-10 text-center space-y-3 shadow-surface"
          >
            <AlertCircle className="w-9 h-9 text-[#EF233C] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#111D48]">Unable to load leaderboard</h2>
            <p className="text-xs text-[#475569] max-w-md mx-auto">{error}</p>
            <button
              type="button"
              onClick={loadLeaderboard}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#007BFF] hover:bg-blue-700 text-white text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-[16px] border border-[#DCE4F2] bg-white p-10 text-center space-y-3 shadow-surface">
            <MediaImage
              src="/images/illustrations/empty-predictions.svg"
              alt="No fans ranked yet"
              width={120}
              height={96}
              className="w-28 h-22 mx-auto rounded-xl border border-[#DCE4F2]"
            />
            <h2 className="font-display text-xl font-bold text-[#111D48]">No fans on the leaderboard yet</h2>
            <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto">
              Standings update automatically at the end of every over once predictions are settled.
            </p>
            <Link
              to="/predictions"
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FFD600] to-[#FF9800] text-[#111D48] text-xs font-extrabold shadow-sm"
            >
              <Trophy className="w-4 h-4" aria-hidden="true" />
              Make a prediction
            </Link>
          </div>
        ) : (
          <>
            {/* 3. TOP 3 PODIUM (shown when >= 3 fans) */}
            {showPodium ? (
              <section aria-label="Top 3 podium" className="grid grid-cols-3 gap-2.5 sm:gap-4 items-end">
                {podiumEntries.map((entry) => {
                  const isFirst = entry.rank === 1;
                  const isSecond = entry.rank === 2;
                  const isMe = user && entry.userId === user.id;
                  const moved = changedRanks.has(entry.userId);

                  const tone = isFirst
                    ? 'border-amber-400 bg-gradient-to-b from-amber-50 via-white to-white py-6'
                    : isSecond
                    ? 'border-slate-300 bg-gradient-to-b from-slate-100 via-white to-white py-5'
                    : 'border-orange-300 bg-gradient-to-b from-orange-50 via-white to-white py-4';

                  const badgeTone = isFirst
                    ? 'bg-amber-500 text-white'
                    : isSecond
                    ? 'bg-slate-600 text-white'
                    : 'bg-orange-600 text-white';

                  return (
                    <article
                      key={entry.userId}
                      className={`rounded-[16px] border shadow-surface px-2.5 sm:px-4 text-center flex flex-col items-center gap-2 transition-all duration-300 motion-reduce:transition-none ${tone} ${
                        isMe ? 'ring-2 ring-[#007BFF]' : ''
                      } ${moved ? 'scale-[1.02] motion-reduce:scale-100' : ''}`}
                    >
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${badgeTone}`}
                      >
                        <Award className="w-3 h-3" aria-hidden="true" />#{entry.rank}
                      </span>
                      <UserAvatar name={entry.name} size={isFirst ? 'lg' : 'md'} />
                      <div className="min-w-0 max-w-full">
                        <p className="text-xs sm:text-sm font-bold text-[#111D48] truncate">
                          {entry.name}
                          {isMe ? ' (You)' : ''}
                        </p>
                        <p className="text-[10px] text-[#64748B] tabular-nums">
                          {entry.exactHits} exact · {entry.adjacentHits} adj
                        </p>
                      </div>
                      <div className="font-display font-extrabold text-xl sm:text-2xl tabular-nums text-[#007BFF]">
                        {entry.points} <span className="text-xs font-semibold text-[#64748B]">pts</span>
                      </div>
                    </article>
                  );
                })}
              </section>
            ) : null}

            {/* 4. RANKED LIST (from 4th place when podium shown, or from 1st when < 3 fans) */}
            {(filteredList.length > 0 || showSearch) ? (
              <section
                aria-label="Ranked fans"
                className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface overflow-hidden"
              >
                <div className="px-4 sm:px-5 py-3.5 border-b border-[#DCE4F2] flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display font-bold text-base text-[#111D48]">
                    {showPodium && !searchQuery.trim() ? 'Rankings (4th Place & Beyond)' : 'All Rankings'}
                  </h2>

                  {showSearch ? (
                    <div className="relative w-full sm:w-64">
                      <label htmlFor="lb-search" className="sr-only">
                        Search fan by name
                      </label>
                      <Search
                        className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="lb-search"
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Find fan..."
                        className="min-h-[44px] w-full pl-9 pr-9 py-1.5 rounded-full border border-[#DCE4F2] bg-[#F8FAFF] text-xs text-[#111D48] focus:bg-white focus:border-[#007BFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
                      />
                      {searchQuery ? (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Clear fan search"
                          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-full text-[#64748B] hover:text-[#111D48] absolute right-1 top-1/2 -translate-y-1/2"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {filteredList.length === 0 ? (
                  <p className="p-6 text-center text-xs text-[#64748B]">
                    No fans matched &ldquo;{searchQuery.trim()}&rdquo;.
                  </p>
                ) : (
                  <ol className="divide-y divide-[#DCE4F2]">
                    {filteredList.map((entry) => {
                      const isMe = user && entry.userId === user.id;
                      const moved = changedRanks.has(entry.userId);
                      return (
                        <li
                          key={entry.userId}
                          className={`px-4 sm:px-5 py-3 flex items-center justify-between gap-3 transition-colors duration-300 motion-reduce:transition-none ${
                            isMe ? 'bg-blue-50/80' : 'hover:bg-[#F8FAFF]'
                          } ${moved ? 'bg-amber-50/70' : ''}`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-full inline-flex items-center justify-center font-display font-extrabold text-xs tabular-nums shrink-0 ${
                                entry.rank === 1
                                  ? 'bg-amber-500 text-white'
                                  : entry.rank === 2
                                  ? 'bg-slate-600 text-white'
                                  : entry.rank === 3
                                  ? 'bg-orange-600 text-white'
                                  : isMe
                                  ? 'bg-[#007BFF] text-white'
                                  : 'bg-[#F1F5FF] text-[#111D48]'
                              }`}
                            >
                              #{entry.rank}
                            </span>
                            <UserAvatar name={entry.name} size="sm" />
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-[#111D48] truncate">
                                {entry.name}
                                {isMe ? (
                                  <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#007BFF] text-white text-[10px] font-bold uppercase">
                                    You
                                  </span>
                                ) : null}
                              </p>
                              <p className="text-[11px] text-[#64748B] tabular-nums">
                                Exact: <strong className="text-[#111D48]">{entry.exactHits}</strong> · Adjacent:{' '}
                                <strong className="text-[#111D48]">{entry.adjacentHits}</strong>
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0 tabular-nums">
                            <span className="font-display font-extrabold text-lg text-[#111D48]">
                              {entry.points}
                            </span>
                            <span className="text-[11px] font-semibold text-[#64748B] ml-1">pts</span>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
            ) : null}
          </>
        )}

        {/* 5. HOW POINTS WORK */}
        <section
          aria-label="How points work"
          className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#475569]"
        >
          <div className="flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#007BFF] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="font-display font-bold text-sm text-[#111D48]">How Points Work</h2>
              <p>
                <strong className="text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> +10 exact
                </strong>{' '}
                bucket · <strong className="text-[#007BFF]">+3 adjacent</strong> bucket ·{' '}
                <strong>0</strong> otherwise. Settled automatically after every completed over. Ties break by points, exact picks, adjacent picks, fewest predictions, and name.
              </p>
            </div>
          </div>

          <Link
            to="/predictions"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111D48] hover:bg-[#1a2b66] text-white text-xs font-bold transition shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
            Predict Next Over
          </Link>
        </section>
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
