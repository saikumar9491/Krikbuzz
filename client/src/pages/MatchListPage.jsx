import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bot,
  MapPin,
  MessageSquare,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  Trophy
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { MediaImage, PlayerPortrait, TeamFlag } from '../components/CricketAssets.jsx';
import { getTeamMeta, outcomeBadgeStyle, parseTeams } from '../utils/format.js';

const QUICK_TILES = [
  {
    title: 'Predict',
    subtitle: 'Next Over',
    to: '/matches/demo?tab=predictions',
    icon: Trophy,
    gradient: 'from-[#2563EB] to-[#1D4ED8]'
  },
  {
    title: 'Leaderboard',
    subtitle: 'Top Fans',
    to: '/#top-predictors',
    icon: BarChart3,
    gradient: 'from-[#9333EA] to-[#6D28D9]'
  },
  {
    title: 'AI Insights',
    subtitle: 'Match Analysis',
    to: '/matches/demo?tab=ai',
    icon: Sparkles,
    gradient: 'from-[#10B981] to-[#0D9488]'
  },
  {
    title: 'Fan Chat',
    subtitle: 'Join the Discussion',
    to: '/matches/demo?tab=chat',
    icon: MessageSquare,
    gradient: 'from-[#EC4899] to-[#DB2777]'
  }
];

const HOME_PREDICT_BUCKETS = [
  { value: '0-5', label: '0–5', sub: 'Runs' },
  { value: '6-10', label: '6–10', sub: 'Runs' },
  { value: '11+', label: '11+', sub: 'Runs' }
];

const AI_CHIPS = [
  { label: 'Top Scorer?', q: 'Who is the top scorer?' },
  { label: 'Most Wickets?', q: 'Who has taken the most wickets?' },
  { label: 'Run Rate?', q: 'What is the current run rate?' }
];

export function MatchListPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [matches, setMatches] = useState([]);
  const [featuredDetail, setFeaturedDetail] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [myPredictions, setMyPredictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Interactive Homepage Prediction Widget state
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [submittingPred, setSubmittingPred] = useState(false);

  // Interactive Homepage Ask the Match Widget state
  const [askInput, setAskInput] = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [askAnswer, setAskAnswer] = useState(null);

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

  useEffect(() => {
    if (!user) {
      setMyPredictions([]);
      return;
    }
    api
      .getMyPredictions('demo')
      .then((res) => setMyPredictions(res.predictions || []))
      .catch(() => {});
  }, [user]);

  const primary = featuredDetail || matches[0] || null;
  const sc = primary?.scorecard || {};
  const [teamA, teamB] = primary ? parseTeams(primary.title) : ['India', 'Australia'];
  const metaA = getTeamMeta(teamA);
  const metaB = getTeamMeta(teamB);
  const innA = primary?.inningsData?.find(
    (i) => String(i.battingTeam).toLowerCase() === teamA.toLowerCase()
  );
  const innB = primary?.inningsData?.find(
    (i) => String(i.battingTeam).toLowerCase() === teamB.toLowerCase()
  );
  const battingA = String(sc.battingTeam || '').toLowerCase() === teamA.toLowerCase();
  const battingB = String(sc.battingTeam || '').toLowerCase() === teamB.toLowerCase();
  const recentBalls =
    Array.isArray(sc.thisOver) && sc.thisOver.length > 0
      ? sc.thisOver
      : (primary?.recentBalls || []).slice(-5).map((b) => b.outcome);

  // Real Top Scorer & Leading Bowler from live inningsData
  const allBatters = (primary?.inningsData || []).flatMap((inn) =>
    (inn.batters || []).map((b) => ({ ...b, team: inn.battingTeam }))
  );
  const topScorer = allBatters.reduce(
    (best, b) => (!best || b.runs > best.runs ? b : best),
    null
  );
  const allBowlers = (primary?.inningsData || []).flatMap((inn) =>
    (inn.bowlers || []).map((bw) => ({ ...bw, team: inn.bowlingTeam }))
  );
  const topBowler = allBowlers.reduce(
    (best, bw) =>
      !best ||
      bw.wickets > best.wickets ||
      (bw.wickets === best.wickets && bw.runsConceded < best.runsConceded)
        ? bw
        : best,
    null
  );

  // Live prediction window
  const predWin = primary?.predictionWindow || {
    cycleNumber: primary?.cycleNumber || 1,
    innings: primary?.innings || 1,
    openOver: (primary?.startedOver || 0) + 1,
    oversPerInnings: primary?.oversPerInnings || 20
  };
  const targetOver = Math.min(predWin.openOver, predWin.oversPerInnings);
  const existingPred = myPredictions.find(
    (p) =>
      p.cycleNumber === predWin.cycleNumber &&
      p.innings === predWin.innings &&
      p.over === targetOver
  );

  async function handleHomePredict() {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!selectedBucket || submittingPred || existingPred) return;
    setSubmittingPred(true);
    try {
      const res = await api.submitPrediction('demo', {
        innings: predWin.innings,
        over: targetOver,
        bucket: selectedBucket
      });
      setMyPredictions((prev) => [res.prediction, ...prev]);
      notify(`Locked in "${selectedBucket}" for Over ${targetOver}!`, 'success');
    } catch (err) {
      notify(err.message || 'Could not submit prediction.', 'error');
    } finally {
      setSubmittingPred(false);
    }
  }

  async function handleHomeAsk(questionText) {
    const q = String(questionText || askInput).trim();
    if (!q || askLoading) return;
    setAskLoading(true);
    try {
      const res = await api.askMatch('demo', q);
      setAskAnswer({ question: q, answer: res.answer, source: res.source });
      setAskInput('');
    } catch (err) {
      notify(err.message || 'Unable to answer right now.', 'error');
    } finally {
      setAskLoading(false);
    }
  }

  const summaries = primary?.inningsSummaries || [];
  const latestSummary = summaries.length > 0 ? summaries[summaries.length - 1] : null;

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-900 flex flex-col overflow-x-hidden">
      <Navbar />

      <main id="main-content" className="flex-1">
        {/* 1. FULL-WIDTH STADIUM HERO WITH REAL INDIA & AUSTRALIA PLAYERS */}
        <section className="relative overflow-hidden bg-[#081226] text-white pb-14 sm:pb-16">
          {/* Wankhede Stadium Night Background */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
            <MediaImage
              src="/images/stadiums/wankhede-night.webp"
              alt=""
              width={1400}
              height={1050}
              priority
              className="w-full h-full object-cover object-center opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0F2C67]/90 via-[#081226]/75 to-[#5B3A08]/85" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#081226] via-transparent to-[#081226]/65" />
          </div>

          <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
              {/* Left Player Spotlight: India (Virat Kohli) */}
              <div className="hidden lg:flex lg:col-span-3 justify-start">
                <div className="relative w-56 h-64 rounded-2xl overflow-hidden border-2 border-blue-400/50 shadow-2xl bg-slate-900">
                  <MediaImage
                    src="/images/players/virat-kohli.webp"
                    alt="Archival photograph of Virat Kohli"
                    width={480}
                    height={508}
                    priority
                    className="w-full h-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-blue-950/90 via-transparent to-transparent" />
                  <div className="absolute bottom-2.5 left-3 flex items-center gap-2">
                    <TeamFlag teamName="India" size="sm" />
                    <span className="font-display font-bold text-xs text-white">V. Kohli</span>
                  </div>
                </div>
              </div>

              {/* Center Hero Headline & CTAs */}
              <div className="lg:col-span-6 text-center space-y-4 py-2">
                <div className="inline-flex items-center gap-2 flex-wrap justify-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-600 text-white text-[11px] font-bold uppercase tracking-wider shadow-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" />
                    Live • {primary?.format || 'T20'}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/45 text-amber-200 text-[10px] font-bold uppercase tracking-wider">
                    Simulated Match
                  </span>
                </div>

                {/* Mobile dual player portraits */}
                <div className="flex lg:hidden items-center justify-center gap-3 pt-1">
                  <PlayerPortrait name="V. Kohli" team="India" size="lg" />
                  <span className="font-display font-bold text-sm text-amber-300">VS</span>
                  <PlayerPortrait name="P. Cummins" team="Australia" size="lg" />
                </div>

                <div className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight leading-none">
                  <span className="text-white">IND</span>{' '}
                  <span className="text-[#FACC15] italic text-3xl sm:text-5xl mx-1">vs</span>{' '}
                  <span className="text-white">AUS</span>
                </div>

                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Every Ball. Every Moment.
                </h1>

                <p className="text-xs sm:text-sm text-slate-200 max-w-lg mx-auto leading-relaxed">
                  Experience cricket live with real-time updates, fan predictions and AI-powered
                  match insights.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <Link
                    to="/matches/demo"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#F59E0B] hover:bg-amber-400 text-slate-950 font-display font-bold text-sm shadow-lg transition"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    Watch Live Match
                  </Link>
                  <Link
                    to="/matches/demo?tab=predictions"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#4C1D95]/75 hover:bg-[#5B21B6] border border-purple-300/40 text-white font-display font-semibold text-sm backdrop-blur-sm transition"
                  >
                    <BarChart3 className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    Predict &amp; Compete
                  </Link>
                </div>
              </div>

              {/* Right Player Spotlight: Australia (Pat Cummins) */}
              <div className="hidden lg:flex lg:col-span-3 justify-end">
                <div className="relative w-56 h-64 rounded-2xl overflow-hidden border-2 border-amber-400/60 shadow-2xl bg-slate-900">
                  <MediaImage
                    src="/images/players/pat-cummins.webp"
                    alt="Archival photograph of Pat Cummins"
                    width={480}
                    height={615}
                    priority
                    className="w-full h-full object-cover object-top"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-amber-950/90 via-transparent to-transparent" />
                  <div className="absolute bottom-2.5 right-3 flex items-center gap-2">
                    <span className="font-display font-bold text-xs text-white">P. Cummins</span>
                    <TeamFlag teamName="Australia" size="sm" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 -mt-8 pb-8 space-y-6">
          {/* 2. FLOATING LIVE MATCH SCORE CARD + WANKHEDE STADIUM CARD */}
          <section id="live-matches" className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Live Scoreboard Strip */}
            <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 shadow-broadcast p-4 sm:p-5 flex flex-col justify-between gap-4">
              {error && !primary ? (
                <div role="alert" className="text-center py-6 space-y-2">
                  <AlertCircle className="w-7 h-7 text-red-600 mx-auto" aria-hidden="true" />
                  <p className="text-sm font-semibold text-slate-900">{error}</p>
                  <button
                    type="button"
                    onClick={fetchAll}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#047857] text-white text-xs font-bold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Retry
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" />
                      Live
                    </span>
                    <Link
                      to="/matches/demo"
                      className="text-xs font-bold text-[#2563EB] hover:underline inline-flex items-center gap-1"
                    >
                      Open Match Centre
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    {/* Team A (India) */}
                    <div className="flex items-center gap-3.5">
                      <TeamFlag teamName={teamA} size="xl" />
                      <div>
                        <p className="font-display font-bold text-sm text-slate-900">
                          {teamA}{' '}
                          <span className="text-xs font-mono text-slate-500">({metaA.code})</span>
                        </p>
                        {battingA ? (
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <span className="font-display text-3xl font-extrabold tabular-nums text-slate-900">
                              {sc.runs ?? 0}/{sc.wickets ?? 0}
                            </span>
                            <span className="text-xs font-mono text-slate-500">
                              ({sc.overs ?? '0.0'} Ov)
                            </span>
                          </div>
                        ) : innA ? (
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <span className="font-display text-2xl font-bold tabular-nums text-slate-800">
                              {innA.runs}/{innA.wickets}
                            </span>
                            <span className="text-xs font-mono text-slate-500">
                              ({innA.overs} Ov)
                            </span>
                          </div>
                        ) : (
                          <span className="text-sm font-semibold text-slate-500">Yet to bat</span>
                        )}
                        {battingA ? (
                          <p className="text-[11px] font-mono text-slate-500">
                            CRR: <strong className="text-slate-800">{Number(sc.runRate ?? 0).toFixed(2)}</strong>
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {/* Team B (Australia) */}
                    <div className="sm:border-l sm:border-slate-200 sm:pl-5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-display font-bold text-sm text-slate-900">
                          {teamB}{' '}
                          <span className="text-xs font-mono text-slate-500">({metaB.code})</span>
                        </p>
                        {battingB ? (
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <span className="font-display text-3xl font-extrabold tabular-nums text-slate-900">
                              {sc.runs ?? 0}/{sc.wickets ?? 0}
                            </span>
                            <span className="text-xs font-mono text-slate-500">
                              ({sc.overs ?? '0.0'} Ov)
                            </span>
                          </div>
                        ) : innB ? (
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <span className="font-display text-2xl font-bold tabular-nums text-slate-800">
                              {innB.runs}/{innB.wickets}
                            </span>
                            <span className="text-xs font-mono text-slate-500">
                              ({innB.overs} Ov)
                            </span>
                          </div>
                        ) : (
                          <span className="text-base font-bold text-slate-600">Yet to bat</span>
                        )}
                        {battingB ? (
                          <p className="text-[11px] font-mono text-slate-500">
                            CRR: <strong className="text-slate-800">{Number(sc.runRate ?? 0).toFixed(2)}</strong>
                          </p>
                        ) : null}
                      </div>
                      <TeamFlag teamName={teamB} size="xl" />
                    </div>
                  </div>

                  {/* This Over Pills */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-semibold text-slate-600 mr-1">This Over:</span>
                      {recentBalls.length === 0 ? (
                        <span className="text-xs text-slate-400 italic">New over…</span>
                      ) : (
                        recentBalls.map((o, idx) => (
                          <span
                            key={`${idx}-${o}`}
                            className={`w-7 h-7 inline-flex items-center justify-center rounded-full border font-mono text-[11px] tabular-nums ${outcomeBadgeStyle(
                              o
                            )}`}
                          >
                            {o}
                          </span>
                        ))
                      )}
                    </div>
                    {primary?.lastResult ? (
                      <span className="text-[11px] font-medium text-amber-700">
                        Prev: {primary.lastResult}
                      </span>
                    ) : null}
                  </div>
                </>
              )}
            </div>

            {/* Wankhede Stadium Card */}
            <Link
              to="/matches/demo"
              className="lg:col-span-4 relative rounded-2xl overflow-hidden border border-slate-200 shadow-broadcast min-h-[168px] group"
            >
              <MediaImage
                src="/images/stadiums/wankhede-panorama.webp"
                alt="Wankhede Stadium, Mumbai"
                width={1280}
                height={960}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />
              <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between gap-2 text-white">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                  <MapPin className="w-4 h-4 text-[#FACC15] shrink-0" aria-hidden="true" />
                  {primary?.venue || 'Wankhede Stadium, Mumbai'}
                </span>
                <span className="text-[10px] font-mono text-slate-300">CC BY 3.0</span>
              </div>
            </Link>
          </section>

          {/* 3. FOUR COLORFUL QUICK-ACTION FEATURE TILES */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {QUICK_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.title}
                  to={tile.to}
                  className={`rounded-2xl bg-gradient-to-r ${tile.gradient} text-white px-5 py-4 shadow-md hover:brightness-110 transition flex items-center gap-3.5`}
                >
                  <span className="w-11 h-11 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-white" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display font-bold text-sm sm:text-base leading-tight">
                      {tile.title}
                    </h2>
                    <p className="text-[11px] text-white/85 truncate">{tile.subtitle}</p>
                  </div>
                </Link>
              );
            })}
          </section>

          {/* 4. THREE-COLUMN SHOWCASE: TOP PERFORMERS | PREDICT NEXT OVER | ASK THE MATCH */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Column 1: Top Performers (Real live stats + real portraits) */}
            <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 shadow-surface overflow-hidden flex flex-col">
              <div className="px-4 py-3 bg-[#0F172A] text-white flex items-center justify-between gap-2">
                <h2 className="font-display font-bold text-sm flex items-center gap-2">
                  <Star className="w-4 h-4 text-[#FACC15] fill-[#FACC15]" aria-hidden="true" />
                  Top Performers
                </h2>
                <Link
                  to="/matches/demo?tab=scorecard"
                  className="text-xs font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1"
                >
                  View All <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
              </div>

              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 items-center">
                {topScorer ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-center gap-2.5">
                    <PlayerPortrait name={topScorer.name} team={topScorer.team} size="lg" />
                    <div className="min-w-0">
                      <p className="font-display font-bold text-xs text-slate-900 truncate">
                        {topScorer.name}
                      </p>
                      <p className="text-[10px] text-slate-500">Top Scorer</p>
                      <p className="font-display font-extrabold text-lg text-slate-900 tabular-nums leading-tight mt-0.5">
                        {topScorer.runs}{' '}
                        <span className="text-xs font-normal text-slate-500">({topScorer.balls})</span>
                      </p>
                      <p className="text-[10px] font-mono text-slate-500">
                        4s: {topScorer.fours} | 6s: {topScorer.sixes}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                    Waiting for batting stats
                  </div>
                )}

                {topBowler ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-center gap-2.5">
                    <PlayerPortrait name={topBowler.name} team={topBowler.team} size="lg" />
                    <div className="min-w-0">
                      <p className="font-display font-bold text-xs text-slate-900 truncate">
                        {topBowler.name}
                      </p>
                      <p className="text-[10px] text-slate-500">Leading Bowler</p>
                      <p className="font-display font-extrabold text-lg text-slate-900 tabular-nums leading-tight mt-0.5">
                        {topBowler.wickets}/{topBowler.runsConceded}{' '}
                        <span className="text-xs font-normal text-slate-500">({topBowler.overs})</span>
                      </p>
                      <p className="text-[10px] font-mono text-slate-500">
                        Econ: {Number(topBowler.economy ?? 0).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                    Waiting for bowling stats
                  </div>
                )}
              </div>
            </div>

            {/* Column 2: Predict Next Over! Interactive Card with Real Trophy */}
            <div className="lg:col-span-4 relative rounded-2xl overflow-hidden bg-[#1E1B4B] text-white shadow-surface p-5 flex flex-col justify-between gap-3">
              <MediaImage
                src="/images/trophies/cricket-trophy.webp"
                alt="ICC Cricket World Cup Trophy"
                width={800}
                height={600}
                className="pointer-events-none select-none absolute -left-8 bottom-0 w-44 h-full object-cover opacity-30"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0F172A]/85 via-[#1E1B4B]/80 to-[#312E81]/85" />

              <div className="relative text-center space-y-1">
                <h2 className="font-display text-xl font-extrabold text-white">
                  Predict <span className="text-[#FACC15]">Next Over!</span>
                </h2>
                <p className="text-xs text-slate-200">
                  How many runs will be scored in{' '}
                  <strong className="text-white">Over {targetOver}</strong>?
                </p>
              </div>

              {existingPred ? (
                <div className="relative rounded-xl bg-white/15 border border-emerald-400/50 p-3 text-center text-xs">
                  Locked in <strong className="text-[#FACC15]">{existingPred.bucket}</strong> for
                  Over {targetOver} (+10 exact / +3 adjacent)
                </div>
              ) : (
                <div className="relative space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {HOME_PREDICT_BUCKETS.map((b) => {
                      const active = selectedBucket === b.value;
                      return (
                        <button
                          key={b.value}
                          type="button"
                          onClick={() => setSelectedBucket(b.value)}
                          className={`rounded-xl py-2.5 px-2 text-center transition font-display ${
                            active
                              ? 'bg-[#FACC15] text-slate-950 font-extrabold shadow-md ring-2 ring-white'
                              : 'bg-white text-slate-900 font-bold hover:bg-slate-100'
                          }`}
                        >
                          <span className="block text-sm tabular-nums">{b.label}</span>
                          <span className="block text-[10px] opacity-75">{b.sub}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={submittingPred}
                    onClick={handleHomePredict}
                    className="w-full py-2.5 rounded-full bg-[#F59E0B] hover:bg-amber-400 text-slate-950 font-display font-bold text-xs shadow-md transition disabled:opacity-50"
                  >
                    {submittingPred
                      ? 'Submitting…'
                      : user
                      ? `Submit Prediction →`
                      : `Log in to Predict →`}
                  </button>
                </div>
              )}
            </div>

            {/* Column 3: Ask the Match Interactive Card */}
            <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 shadow-surface p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5 text-[#2563EB]" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display font-bold text-sm text-slate-900 leading-tight">
                    Ask the Match
                  </h2>
                  <p className="text-[11px] text-slate-500">Your Cricket AI Assistant</p>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleHomeAsk();
                }}
                className="flex items-center gap-2"
              >
                <label htmlFor="home-ask-input" className="sr-only">
                  Ask a question about the match
                </label>
                <input
                  id="home-ask-input"
                  type="text"
                  value={askInput}
                  onChange={(e) => setAskInput(e.target.value)}
                  placeholder="Ask a question..."
                  maxLength={300}
                  className="flex-1 min-w-0 rounded-full bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={askLoading || !askInput.trim()}
                  aria-label="Ask AI"
                  className="w-9 h-9 rounded-full bg-[#2563EB] hover:bg-blue-700 text-white inline-flex items-center justify-center shrink-0 disabled:opacity-40 transition"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              {askAnswer ? (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-[11px] text-slate-700 leading-snug">
                  <strong className="text-slate-900 block mb-0.5">{askAnswer.question}</strong>
                  <span>{askAnswer.answer}</span>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <span className="text-[10px] font-semibold text-slate-500">Suggested:</span>
                <div className="flex flex-wrap gap-1.5">
                  {AI_CHIPS.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      disabled={askLoading}
                      onClick={() => handleHomeAsk(c.q)}
                      className="px-2.5 py-1 rounded-full border border-slate-200 bg-slate-50 hover:border-[#2563EB] hover:text-[#2563EB] text-[11px] font-medium text-slate-700 transition"
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 5. REAL TOP PREDICTORS + LATEST HIGHLIGHTS */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start pt-2">
            <div id="top-predictors" className="lg:col-span-5 scroll-mt-20">
              <LeaderboardPanel
                entries={leaderboard}
                maxEntries={5}
                title="Top Predictors"
                showPodium
              />
            </div>

            <div className="lg:col-span-7">
              {latestSummary ? (
                <article className="rounded-2xl border border-slate-200 bg-white shadow-surface overflow-hidden grid grid-cols-1 sm:grid-cols-12">
                  <div className="sm:col-span-5 relative min-h-[180px]">
                    <MediaImage
                      src="/images/highlights/match-action.webp"
                      alt="Archival international cricket match photograph"
                      width={1200}
                      height={678}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                    <span className="absolute bottom-2.5 left-3 px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider">
                      Innings {latestSummary.innings} Recap
                    </span>
                  </div>
                  <div className="sm:col-span-7 p-5 space-y-2.5">
                    <h2 className="font-display font-bold text-base text-slate-900">
                      {latestSummary.headline}
                    </h2>
                    <ul className="space-y-1.5 text-xs text-slate-600 list-disc list-inside">
                      {(latestSummary.highlights || []).map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                    <Link
                      to="/matches/demo?tab=scorecard"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline pt-1"
                    >
                      View full scorecard <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                  Match highlights appear automatically when an innings concludes.
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
