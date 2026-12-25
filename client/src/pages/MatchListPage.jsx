import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  MapPin,
  MessageSquare,
  Play,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  Zap
} from 'lucide-react';
import { api } from '../api/client.js';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { MediaImage, PlayerPortrait, StadiumBackdrop, TeamFlag } from '../components/CricketAssets.jsx';
import { getTeamMeta, outcomeBadgeStyle, parseTeams } from '../utils/format.js';

export function MatchListPage() {
  const [matches, setMatches] = useState([]);
  const [featuredDetail, setFeaturedDetail] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  async function fetchAll() {
    setError(null);
    try {
      const [listRes, detailRes, lbRes] = await Promise.all([
        api.listMatches(),
        api.getMatch('demo').catch(() => null),
        api.getLeaderboard('demo').catch(() => ({ leaderboard: [] }))
      ]);
      setMatches(listRes.matches || []);
      if (detailRes?.match) setFeaturedDetail(detailRes.match);
      setLeaderboard(lbRes?.leaderboard || []);
    } catch (err) {
      setError(err.message || 'Unable to load live matches.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 5000);
    return () => clearInterval(interval);
  }, []);

  const primary = featuredDetail || matches[0] || null;
  const psc = primary?.scorecard || {};
  const [pTeamA, pTeamB] = primary ? parseTeams(primary.title) : ['India', 'Australia'];
  const pInn1 = primary?.inningsData?.find((i) => i.innings === 1) || null;
  const pInn2 = primary?.inningsData?.find((i) => i.innings === 2) || null;
  const pBattingMeta = getTeamMeta(psc.battingTeam || pTeamA);
  const pSummaries = primary?.inningsSummaries || [];
  const latestSummary = pSummaries.length > 0 ? pSummaries[pSummaries.length - 1] : null;
  const pRecentBalls = Array.isArray(psc.thisOver) && psc.thisOver.length > 0
    ? psc.thisOver
    : (primary?.recentBalls || []).slice(-6).map((b) => b.outcome);

  return (
    <div className="min-h-screen bg-arena-950 text-ivory flex flex-col overflow-x-hidden">
      <Navbar />

      <main id="main-content" className="flex-1">
        {/* 1. FULL-WIDTH STADIUM HERO WITH LIVE MATCH PREVIEW */}
        <section className="relative overflow-hidden border-b border-slate-200 stadium-grid-bg text-white">
          <StadiumBackdrop variant="hero" />

          <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left Copy & CTAs */}
              <div className="lg:col-span-6 space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-200">
                    Live Cricket Broadcast
                  </span>
                </div>

                <h1 className="font-display text-4xl sm:text-5xl xl:text-6xl font-bold tracking-tight text-white leading-[1.05]">
                  Every Ball.
                  <br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-teal-200 to-sky-300">
                    Every Moment.
                  </span>
                </h1>

                <p className="text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed">
                  Experience cricket live with instant scores, fan predictions and AI-powered match
                  insights — built around persistent live data and real-time commentary.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to="/matches/demo"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 text-slate-950 font-display font-bold text-sm hover:bg-emerald-400 shadow-lg transition"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    Watch Live Match
                  </Link>
                  <Link
                    to="/matches/demo?tab=predictions"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-white/25 bg-white/10 text-white font-display font-semibold text-sm hover:bg-white/20 transition backdrop-blur-sm"
                  >
                    <Trophy className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    Predict &amp; Compete
                  </Link>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                    Real-time WebSocket feed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                    Grounded AI analyst
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    Free-to-play points
                  </span>
                </div>
              </div>

              {/* Right Prominent Live Match Preview */}
              <div className="lg:col-span-6">
                {loading && !primary ? (
                  <div className="h-72 rounded-2xl border border-white/15 bg-white/10 animate-pulse" />
                ) : primary ? (
                  <Link
                    to={`/matches/${encodeURIComponent(primary.matchId)}`}
                    className="block group rounded-2xl border border-slate-200 hover:border-emerald-400 bg-white text-slate-900 shadow-xl overflow-hidden transition"
                  >
                    <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10px] font-bold uppercase tracking-wider">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" aria-hidden="true" />
                          Live
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600">
                          {primary.format || 'T20'} • Innings {primary.innings}
                        </span>
                        {primary.isSimulated !== false ? (
                          <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold uppercase tracking-wider">
                            Simulated
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[11px] text-slate-500 truncate hidden sm:inline">
                        {primary.venue}
                      </span>
                    </div>

                    <div className="p-5 sm:p-6 space-y-5">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <TeamFlag teamName={psc.battingTeam || pTeamA} size="xl" />
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                              {pBattingMeta.code} • Batting
                            </p>
                            <div className="flex items-baseline gap-2.5 flex-wrap">
                              <span className="font-display text-4xl sm:text-5xl font-bold tabular-nums text-slate-900 leading-none">
                                {psc.runs ?? 0}/{psc.wickets ?? 0}
                              </span>
                              <span className="font-display text-lg font-semibold tabular-nums text-slate-500">
                                ({psc.overs ?? '0.0'} ov)
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0 space-y-1">
                          <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-brand font-bold">
                            <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                            CRR {Number(psc.runRate ?? 0).toFixed(2)}
                          </span>
                          {psc.target ? (
                            <p className="text-[11px] font-mono tabular-nums text-blue-700">
                              Target {psc.target}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-slate-600 truncate">
                          <strong className="text-slate-900">{psc.striker || '—'}</strong>* • Bowl:{' '}
                          <strong className="text-slate-900">{psc.currentBowler || '—'}</strong>
                        </span>
                        <div className="flex items-center gap-1">
                          {pRecentBalls.slice(-6).map((o, i) => (
                            <span
                              key={`${i}-${o}`}
                              className={`min-w-[24px] h-6 px-1 inline-flex items-center justify-center rounded border font-mono text-[10px] tabular-nums ${outcomeBadgeStyle(
                                o
                              )}`}
                            >
                              {o}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 text-xs font-display font-bold text-brand">
                        <span>{primary.lastResult ? `Prev: ${primary.lastResult}` : 'Tap for live commentary & AI'}</span>
                        <span className="inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                          Enter Match Centre
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </Link>
                ) : (
                  <div className="rounded-2xl border border-wicket/40 bg-arena-850 p-6 text-center space-y-3">
                    <AlertCircle className="w-7 h-7 text-wicket mx-auto" aria-hidden="true" />
                    <p className="text-sm text-ivory font-semibold">
                      {error || 'Live match preview unavailable.'}
                    </p>
                    <button
                      type="button"
                      onClick={fetchAll}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand text-arena-950 font-bold text-xs"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      Retry
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-12 space-y-14">
          {/* 2. FEATURED LIVE MATCH SECTION */}
          <section id="live-matches" className="scroll-mt-20 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand">
                  Featured Match
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-ivory tracking-tight mt-0.5">
                  Live Action Right Now
                </h2>
              </div>
              <span className="text-xs text-slate-400">
                Updates automatically from the live match feed
              </span>
            </div>

            {error && matches.length === 0 ? (
              <div
                role="alert"
                className="rounded-2xl border border-wicket/40 bg-arena-850 p-8 text-center space-y-3"
              >
                <AlertCircle className="w-8 h-8 text-wicket mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-ivory">{error}</p>
                <button
                  type="button"
                  onClick={fetchAll}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand text-arena-950 text-xs font-bold hover:bg-brand-400"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Retry
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {(matches.length > 0 ? matches : primary ? [primary] : []).map((m) => {
                  const full = featuredDetail && featuredDetail.matchId === m.matchId ? featuredDetail : m;
                  const sc = full.scorecard || {};
                  const [teamA, teamB] = parseTeams(full.title);
                  const metaA = getTeamMeta(teamA);
                  const metaB = getTeamMeta(teamB);
                  const innA = full.inningsData?.find(
                    (i) => String(i.battingTeam).toLowerCase() === teamA.toLowerCase()
                  );
                  const innB = full.inningsData?.find(
                    (i) => String(i.battingTeam).toLowerCase() === teamB.toLowerCase()
                  );
                  const battingA = String(sc.battingTeam || '').toLowerCase() === teamA.toLowerCase();
                  const battingB = String(sc.battingTeam || '').toLowerCase() === teamB.toLowerCase();
                  const recent = Array.isArray(sc.thisOver) && sc.thisOver.length > 0
                    ? sc.thisOver
                    : (full.recentBalls || []).slice(-6).map((b) => b.outcome);

                  return (
                    <article
                      key={m.matchId}
                      className="rounded-2xl border border-arena-700 bg-arena-850 hover:border-brand/50 transition shadow-surface overflow-hidden"
                    >
                      <div className="px-5 py-3 bg-arena-900/90 border-b border-arena-700/80 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-brand/12 border border-brand/35 text-brand-400 text-[10px] font-bold uppercase tracking-wider">
                            <span className="w-1.5 h-1.5 rounded-full bg-brand animate-pulse" aria-hidden="true" />
                            {full.status || 'live'}
                          </span>
                          {full.isSimulated !== false ? (
                            <span className="px-2 py-0.5 rounded bg-gold/12 border border-gold/35 text-gold-300 text-[10px] font-bold uppercase tracking-wider">
                              Simulated Match
                            </span>
                          ) : null}
                          <span className="text-xs font-medium text-slate-300">
                            {full.format || 'T20'} • Innings {full.innings}
                          </span>
                        </div>

                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <MapPin className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                          {full.venue}
                        </span>
                      </div>

                      <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                        {/* Teams & both innings */}
                        <div className="lg:col-span-6 space-y-4">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <TeamFlag teamName={teamA} size="lg" />
                              <div className="min-w-0">
                                <span className="font-display font-bold text-lg text-ivory block leading-tight">
                                  {teamA}
                                </span>
                                <span className="text-[11px] font-mono text-slate-400">
                                  {metaA.code}
                                  {battingA ? ' • Batting' : ''}
                                </span>
                              </div>
                            </div>
                            <div className="text-right font-mono tabular-nums shrink-0">
                              {battingA ? (
                                <>
                                  <span className="font-display text-2xl font-bold text-ivory">
                                    {sc.runs ?? 0}/{sc.wickets ?? 0}
                                  </span>
                                  <span className="text-xs text-slate-400 ml-1.5">({sc.overs ?? '0.0'})</span>
                                </>
                              ) : innA ? (
                                <>
                                  <span className="font-display text-xl font-bold text-slate-200">
                                    {innA.runs}/{innA.wickets}
                                  </span>
                                  <span className="text-xs text-slate-400 ml-1.5">({innA.overs})</span>
                                </>
                              ) : (
                                <span className="text-xs text-slate-500">Yet to bat</span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <TeamFlag teamName={teamB} size="lg" />
                              <div className="min-w-0">
                                <span className="font-display font-bold text-lg text-ivory block leading-tight">
                                  {teamB}
                                </span>
                                <span className="text-[11px] font-mono text-slate-400">
                                  {metaB.code}
                                  {battingB ? ' • Batting' : ''}
                                </span>
                              </div>
                            </div>
                            <div className="text-right font-mono tabular-nums shrink-0">
                              {battingB ? (
                                <>
                                  <span className="font-display text-2xl font-bold text-ivory">
                                    {sc.runs ?? 0}/{sc.wickets ?? 0}
                                  </span>
                                  <span className="text-xs text-slate-400 ml-1.5">({sc.overs ?? '0.0'})</span>
                                </>
                              ) : innB ? (
                                <>
                                  <span className="font-display text-xl font-bold text-slate-200">
                                    {innB.runs}/{innB.wickets}
                                  </span>
                                  <span className="text-xs text-slate-400 ml-1.5">({innB.overs})</span>
                                </>
                              ) : (
                                <span className="text-xs text-slate-500">Yet to bat</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Stats & recent deliveries */}
                        <div className="lg:col-span-3 lg:border-l lg:border-arena-700/70 lg:pl-6 space-y-2.5 text-xs">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-slate-300">
                            <span>CRR <strong className="text-ivory">{Number(sc.runRate ?? 0).toFixed(2)}</strong></span>
                            {sc.target ? (
                              <span className="text-boundary-300 font-semibold">
                                Need {Math.max(0, sc.target - (sc.runs ?? 0))} off target {sc.target}
                              </span>
                            ) : null}
                          </div>
                          {recent.length > 0 ? (
                            <div className="flex items-center gap-1 flex-wrap">
                              {recent.map((o, idx) => (
                                <span
                                  key={`${idx}-${o}`}
                                  className={`min-w-[24px] h-6 px-1 inline-flex items-center justify-center rounded border font-mono text-[10px] tabular-nums ${outcomeBadgeStyle(
                                    o
                                  )}`}
                                >
                                  {o}
                                </span>
                              ))}
                            </div>
                          ) : null}
                          {full.lastResult ? (
                            <p className="text-[11px] text-gold-300 font-medium">{full.lastResult}</p>
                          ) : null}
                        </div>

                        {/* Prominent Open Match Centre CTA + India vs Australia Archival Matchup */}
                        <div className="lg:col-span-3 flex flex-col items-stretch lg:items-end justify-center gap-3">
                          <div className="w-full rounded-xl border border-arena-700 bg-arena-900/90 p-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <PlayerPortrait name="V. Kohli" team="India" size="md" />
                              <div className="min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-boundary-300 block">
                                  IND
                                </span>
                                <span className="text-[11px] font-semibold text-ivory truncate block">
                                  V. Kohli
                                </span>
                              </div>
                            </div>
                            <span className="text-[10px] font-display font-bold text-slate-500 px-1">
                              VS
                            </span>
                            <div className="flex items-center gap-2 min-w-0 text-right">
                              <div className="min-w-0">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-gold-300 block">
                                  AUS
                                </span>
                                <span className="text-[11px] font-semibold text-ivory truncate block">
                                  P. Cummins
                                </span>
                              </div>
                              <PlayerPortrait name="P. Cummins" team="Australia" size="md" />
                            </div>
                          </div>
                          <Link
                            to={`/matches/${encodeURIComponent(full.matchId)}`}
                            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand text-white font-display font-bold text-sm hover:bg-brand-600 transition"
                          >
                            Open Match Centre
                            <ArrowRight className="w-4 h-4" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. LATEST HIGHLIGHTS + TOP PREDICTORS */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Latest Match Highlights */}
            <div className="lg:col-span-7 space-y-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-boundary">
                  Innings Recap
                </p>
                <h2 className="font-display text-2xl font-bold text-ivory tracking-tight mt-0.5">
                  Latest Match Highlights
                </h2>
              </div>

              {latestSummary ? (
                <article className="rounded-2xl border border-arena-700 bg-arena-850 overflow-hidden shadow-surface">
                  <div className="relative h-44 sm:h-52 overflow-hidden">
                    <MediaImage
                      src="/images/highlights/match-action.webp"
                      alt="Archival international cricket match at stadium"
                      width={1200}
                      height={678}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent" />
                    <div className="absolute bottom-3 left-5 right-5 flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-600/80 border border-blue-400/50 text-white text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm">
                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                        AI Innings Summary • Innings {latestSummary.innings}
                      </span>
                      <span className="text-[11px] text-slate-200">Grounded in match scorecard</span>
                    </div>
                  </div>
                  <div className="p-6 space-y-4">
                    <h3 className="font-display text-xl font-bold text-slate-900 leading-snug">
                      {latestSummary.headline}
                    </h3>
                    <ul className="space-y-2.5">
                      {(latestSummary.highlights || []).map((h, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-3 text-sm text-slate-600 leading-relaxed"
                        >
                          <span className="w-6 h-6 rounded-lg bg-emerald-50 border border-emerald-200 text-brand font-display font-bold text-xs inline-flex items-center justify-center shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                    <Link
                      to="/matches/demo?tab=scorecard"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-brand hover:underline pt-1"
                    >
                      View full scorecard
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ) : (
                <div className="rounded-2xl border border-dashed border-arena-700 bg-arena-850/60 p-8 text-center text-sm text-slate-400">
                  Match highlights appear automatically when an innings concludes.
                </div>
              )}
            </div>

            {/* Real Top Predictors Leaderboard */}
            <div id="top-predictors" className="lg:col-span-5 scroll-mt-20 space-y-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
                  Championship Standings
                </p>
                <h2 className="font-display text-2xl font-bold text-ivory tracking-tight mt-0.5">
                  Top Predictors
                </h2>
              </div>
              <LeaderboardPanel entries={leaderboard} maxEntries={5} title="Top Predictors" showPodium />
            </div>
          </section>

          {/* 4. HOW PREDICTIONS WORK */}
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-gold">
                  Predict &amp; Compete
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-ivory tracking-tight mt-0.5">
                  How Over Predictions Work
                </h2>
              </div>
              <div className="hidden sm:flex items-center gap-3">
                <MediaImage
                  src="/images/trophies/cricket-trophy.webp"
                  alt="ICC Cricket World Cup Trophy"
                  width={800}
                  height={600}
                  className="w-20 h-14 rounded-xl border border-gold/30 object-cover"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  step: '01',
                  title: 'Lock Before the First Ball',
                  desc: 'Submit your prediction for the upcoming over while the window is open. Once the first delivery starts, picks lock server-side.'
                },
                {
                  step: '02',
                  title: 'Pick a Runs Bucket',
                  desc: 'Forecast total runs including extras for that over: 0–5 (tight), 6–10 (steady), or 11+ (big over).'
                },
                {
                  step: '03',
                  title: 'Score Points Live',
                  desc: 'Earn +10 points for an exact bucket match and +3 points for the adjacent bucket. Free-to-play points only.'
                }
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-arena-700 bg-arena-850 p-6 space-y-3"
                >
                  <span className="font-display font-bold text-2xl text-gold">{item.step}</span>
                  <h3 className="font-display font-bold text-base text-ivory">{item.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* REAL CRICKET PHOTOGRAPHY GALLERY */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand">
                  Matchday Atmosphere
                </p>
                <h2 className="font-display text-2xl font-bold text-ivory tracking-tight mt-0.5">
                  From the Boundary to the Pavilion
                </h2>
              </div>
              <span className="text-[11px] text-slate-400">
                Archival Wikimedia Commons photography • Live match data is simulated
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  src: '/images/highlights/batting-action.webp',
                  w: 1000,
                  h: 754,
                  tag: 'Batting Action',
                  caption: 'Front-foot drive in competitive match play',
                  credit: 'Kroome111 • CC BY 4.0'
                },
                {
                  src: '/images/highlights/bowling-action.webp',
                  w: 1200,
                  h: 766,
                  tag: 'Pace Attack',
                  caption: 'Jasprit Bumrah steaming in at Trent Bridge',
                  credit: 'Wikimedia Commons • CC BY 2.0'
                },
                {
                  src: '/images/highlights/celebration.webp',
                  w: 1000,
                  h: 666,
                  tag: 'Victory Moment',
                  caption: 'Championship team celebration on the outfield',
                  credit: 'Wikimedia Commons • CC BY-SA 4.0'
                }
              ].map((card) => (
                <figure
                  key={card.tag}
                  className="relative rounded-2xl border border-arena-700 overflow-hidden bg-arena-850 h-56 group"
                >
                  <MediaImage
                    src={card.src}
                    alt={card.caption}
                    width={card.w}
                    height={card.h}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-transparent" />
                  <figcaption className="absolute inset-x-4 bottom-3.5 space-y-1">
                    <span className="inline-block px-2 py-0.5 rounded bg-emerald-600/90 text-white text-[10px] font-bold uppercase tracking-wider">
                      {card.tag}
                    </span>
                    <p className="text-xs font-semibold text-white leading-snug">{card.caption}</p>
                    <p className="text-[10px] text-slate-300">{card.credit}</p>
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>

          {/* 5. AI MATCH INSIGHTS INTRO + LIVE FEATURES */}
          <section className="relative rounded-2xl border border-slate-200 overflow-hidden bg-slate-900 text-white p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <MediaImage
              src="/images/stadiums/wankhede-panorama.webp"
              alt=""
              width={1280}
              height={960}
              className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-20"
            />
            <div className="relative lg:col-span-5 space-y-4">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/20 border border-blue-400/40 text-blue-200 text-[10px] font-bold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                AI Match Analyst
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Insights Grounded in Every Delivery
              </h2>
              <p className="text-sm text-slate-200 leading-relaxed">
                Ask natural questions about top scorers, wickets, run rates, or the biggest over.
                Every number is computed deterministically from stored match data — AI never invents
                statistics.
              </p>
              <Link
                to="/matches/demo?tab=ai"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-display font-bold text-xs hover:bg-blue-500 transition"
              >
                Try AI Match Analyst
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="relative lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {[
                {
                  icon: Zap,
                  tone: 'text-emerald-700 bg-emerald-50 border-emerald-200',
                  title: 'Instant Ball Feed',
                  desc: 'Native WebSocket broadcasting with ordered replay on reconnect so no ball is skipped.'
                },
                {
                  icon: Sparkles,
                  tone: 'text-blue-700 bg-blue-50 border-blue-200',
                  title: 'Async AI Commentary',
                  desc: 'Generated asynchronously per delivery so AI latency never delays the scoreboard.'
                },
                {
                  icon: MessageSquare,
                  tone: 'text-amber-700 bg-amber-50 border-amber-200',
                  title: 'AI-Moderated Chat',
                  desc: 'Real-time fan discussion with sliding-window rate limiting and automated abuse filtering.'
                },
                {
                  icon: BarChart3,
                  tone: 'text-cyan-700 bg-cyan-50 border-cyan-200',
                  title: 'Live Charts & Scorecards',
                  desc: 'Interactive over-by-over run charts and full batting/bowling tables synced to the ball.'
                }
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-xl border border-slate-200 bg-white text-slate-900 p-4 space-y-2 shadow-sm"
                  >
                    <span className={`w-9 h-9 rounded-lg border inline-flex items-center justify-center ${feat.tone}`}>
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <h3 className="font-display font-bold text-sm text-slate-900">{feat.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
