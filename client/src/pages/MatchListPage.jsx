import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bot,
  Clapperboard,
  Clock,
  MapPin,
  MessageSquare,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
  Wifi
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { MediaImage, PlayerPortrait } from '../components/CricketAssets.jsx';
import { getTeamMeta, outcomeBadgeStyle, parseTeams } from '../utils/format.js';

const SHORTCUT_TILES = [
  {
    title: 'Predict',
    subtitle: 'Next Over',
    to: '/matches/demo?tab=predictions',
    icon: Trophy,
    gradient: 'linear-gradient(135deg, #009DFF, #0047D9)',
    iconColor: '#007BFF',
    desktopIconClass: 'text-[#FFD600]'
  },
  {
    title: 'Leaderboard',
    subtitle: 'Top Fans',
    to: '/matches/demo?tab=leaderboard',
    icon: BarChart3,
    gradient: 'linear-gradient(135deg, #FF9800, #F4511E)',
    iconColor: '#FF9800',
    desktopIconClass: 'text-white'
  },
  {
    title: 'AI Insights',
    subtitle: 'Match Analysis',
    to: '/matches/demo?tab=ai',
    icon: Sparkles,
    gradient: 'linear-gradient(135deg, #B517E8, #6517C9)',
    iconColor: '#9C27D9',
    desktopIconClass: 'text-white'
  },
  {
    title: 'Fan Chat',
    subtitle: 'Join the Discussion',
    to: '/matches/demo?tab=chat',
    icon: MessageSquare,
    gradient: 'linear-gradient(135deg, #FF329B, #E60073)',
    iconColor: '#E60073',
    desktopIconClass: 'text-white'
  }
];

const HOME_PREDICT_BUCKETS = [
  { value: '0-5', label: '0–5', sub: 'Runs' },
  { value: '6-10', label: '6–10', sub: 'Runs' },
  { value: '11+', label: '11+', sub: 'Runs' }
];

const AI_CHIPS = [
  {
    label: 'Who is the top scorer?',
    q: 'Who is the top scorer?',
    icon: BarChart3,
    iconColor: 'text-[#00BFA6]'
  },
  {
    label: 'Who has taken the most wickets?',
    q: 'Who has taken the most wickets?',
    icon: Trophy,
    iconColor: 'text-[#FFB800]'
  },
  {
    label: 'What is the current run rate?',
    q: 'What is the current run rate?',
    icon: TrendingUp,
    iconColor: 'text-[#007BFF]'
  },
  {
    label: 'What happened in the last over?',
    q: 'What happened in the last over?',
    icon: Clock,
    iconColor: 'text-[#9C27D9]'
  }
];

const HIGHLIGHT_FILTERS = [
  'All',
  'Boundaries',
  'Wickets',
  'Top Performances',
  'Innings Summary',
  'Results'
];

function RoundFlag({ teamName }) {
  const meta = getTeamMeta(teamName);
  const src =
    meta.countryKey === 'india'
      ? '/images/teams/india-flag.svg'
      : meta.countryKey === 'australia'
      ? '/images/teams/australia-flag.svg'
      : null;

  if (!src) {
    return (
      <span className="w-12 h-12 rounded-full bg-slate-100 border border-slate-200 inline-flex items-center justify-center font-display font-bold text-sm text-[#101A5C] shrink-0">
        {meta.code}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={`${meta.name} flag`}
      width={56}
      height={56}
      className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover ring-2 ring-slate-200 shadow-sm shrink-0"
    />
  );
}

export function MatchListPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [match, setMatch] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [myPredictions, setMyPredictions] = useState([]);
  const [lastSeq, setLastSeq] = useState(0);
  const [alertCount, setAlertCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [submittingPred, setSubmittingPred] = useState(false);

  const [askInput, setAskInput] = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [askAnswer, setAskAnswer] = useState(null);
  const [highlightFilter, setHighlightFilter] = useState('All');

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [detailRes, lbRes] = await Promise.all([
        api.getMatch('demo'),
        api.getLeaderboard('demo').catch(() => ({ leaderboard: [] }))
      ]);
      if (detailRes?.match) {
        setMatch(detailRes.match);
        setLastSeq(detailRes.match.lastSeq || 0);
      }
      setLeaderboard(lbRes?.leaderboard || []);
    } catch (err) {
      setError(err.message || 'Unable to load live match data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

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

  const handleBall = useCallback(
    (msg) => {
      const incoming = msg.ball;
      if (!incoming) return;
      setLastSeq((prev) => Math.max(prev, msg.seq));

      let needsRefresh = false;
      setMatch((prev) => {
        if (!prev) return prev;
        const nextCycle =
          msg.predictionWindow?.cycleNumber ?? incoming.cycleNumber ?? prev.cycleNumber;
        const nextInnings = msg.predictionWindow?.innings ?? incoming.innings ?? prev.innings;
        const nextSc = msg.scorecard || incoming.snapshot || prev.scorecard;
        if (nextCycle !== prev.cycleNumber || nextInnings !== prev.innings) {
          needsRefresh = true;
        }
        return {
          ...prev,
          lastSeq: Math.max(prev.lastSeq || 0, msg.seq),
          cycleNumber: nextCycle,
          innings: nextInnings,
          startedOver: msg.predictionWindow?.lockedUpToOver ?? prev.startedOver,
          scorecard: nextSc,
          predictionWindow: msg.predictionWindow || prev.predictionWindow,
          lastResult: incoming.resultText || prev.lastResult
        };
      });

      if (!msg.replayed && (incoming.isWicket || incoming.outcome === '4' || incoming.outcome === '6')) {
        setAlertCount((c) => Math.min(99, c + 1));
      }

      if (
        !msg.replayed &&
        (needsRefresh || incoming.isWicket || incoming.legalBallNumberInOver === 6 || incoming.inningsEnded)
      ) {
        api
          .getMatch('demo')
          .then((res) => {
            if (res?.match) setMatch(res.match);
          })
          .catch(() => {});
      }
    },
    []
  );

  const handleLeaderboard = useCallback((msg) => {
    if (Array.isArray(msg.leaderboard)) {
      setLeaderboard(msg.leaderboard);
    }
  }, []);

  const { status: wsStatus, replayedCount } = useMatchSocket({
    matchId: 'demo',
    initialSeq: lastSeq,
    enabled: !loading && !error,
    onBall: handleBall,
    onLeaderboard: handleLeaderboard
  });

  const sc = match?.scorecard || {};
  const [teamA, teamB] = match ? parseTeams(match.title) : ['India', 'Australia'];
  const metaA = getTeamMeta(teamA);
  const metaB = getTeamMeta(teamB);
  const innA = match?.inningsData?.find(
    (i) => String(i.battingTeam).toLowerCase() === teamA.toLowerCase()
  );
  const innB = match?.inningsData?.find(
    (i) => String(i.battingTeam).toLowerCase() === teamB.toLowerCase()
  );
  const battingA = String(sc.battingTeam || '').toLowerCase() === teamA.toLowerCase();
  const battingB = String(sc.battingTeam || '').toLowerCase() === teamB.toLowerCase();
  const recentBalls =
    Array.isArray(sc.thisOver) && sc.thisOver.length > 0
      ? sc.thisOver
      : (match?.recentBalls || []).slice(-5).map((b) => b.outcome);

  // Real Top Scorer & Leading Wicket-Taker from live inningsData
  const allBatters = (match?.inningsData || []).flatMap((inn) =>
    (inn.batters || []).map((b) => ({ ...b, team: inn.battingTeam }))
  );
  const topScorer = allBatters.reduce(
    (best, b) => (!best || b.runs > best.runs ? b : best),
    null
  );
  const allBowlers = (match?.inningsData || []).flatMap((inn) =>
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

  // Live server-authoritative prediction window
  const predWin = match?.predictionWindow || {
    cycleNumber: match?.cycleNumber || 1,
    innings: match?.innings || 1,
    openOver: (match?.startedOver || 0) + 1,
    oversPerInnings: match?.oversPerInnings || 20
  };
  const targetOver = Math.min(predWin.openOver, predWin.oversPerInnings);
  const allOversStarted = predWin.openOver > predWin.oversPerInnings;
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
    if (!selectedBucket || submittingPred || existingPred || allOversStarted) return;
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

  return (
    <div className="min-h-screen bg-[#F1F5FF] text-[#111D48] flex flex-col overflow-x-hidden">
      <Navbar wsStatus={wsStatus} replayedCount={replayedCount} alertCount={alertCount} />

      <main id="main-content" className="flex-1">
        {/* 2. HERO (~340px on desktop): Floodlit stadium, India left, Australia right, gold & blue diagonal stripes */}
        <section className="relative overflow-hidden bg-[#0B1246] text-white min-h-[310px] lg:h-[345px] flex items-center pb-7 lg:pb-8">
          {/* Floodlit Wankhede Stadium background */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
            <MediaImage
              src="/images/stadiums/wankhede-night.webp"
              alt=""
              width={1400}
              height={1050}
              priority
              className="w-full h-full object-cover object-center opacity-50"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#101A5C]/85 via-[#0B1246]/60 to-[#101A5C]/85" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1246] via-transparent to-[#101A5C]/60" />
          </div>

          {/* Gold & Blue Diagonal Stripes */}
          <div
            className="pointer-events-none hidden sm:block absolute left-0 bottom-0 w-96 h-full opacity-80"
            style={{
              background:
                'linear-gradient(125deg, transparent 42%, rgba(255,194,26,0.85) 42%, rgba(255,194,26,0.85) 47%, transparent 47%, transparent 50%, rgba(18,104,224,0.65) 50%, rgba(18,104,224,0.65) 58%, transparent 58%)'
            }}
            aria-hidden="true"
          />
          <div
            className="pointer-events-none hidden sm:block absolute right-0 bottom-0 w-96 h-full opacity-80"
            style={{
              background:
                'linear-gradient(55deg, transparent 42%, rgba(18,104,224,0.75) 42%, rgba(18,104,224,0.75) 50%, transparent 50%, transparent 53%, rgba(255,194,26,0.8) 53%, rgba(255,194,26,0.8) 57%, transparent 57%)'
            }}
            aria-hidden="true"
          />

          <div className="relative max-w-[1440px] w-full h-full mx-auto px-4 sm:px-6 flex items-center justify-center">
            {/* Left Player (India - Virat Kohli) */}
            <div className="hidden lg:block pointer-events-none select-none absolute left-0 xl:left-4 bottom-0 w-[320px] xl:w-[370px] h-[335px]">
              <MediaImage
                src="/images/players/virat-kohli.webp"
                alt="Archival photograph of Virat Kohli"
                width={480}
                height={508}
                priority
                className="w-full h-full object-cover object-top scale-105 [mask-image:radial-gradient(ellipse_68%_78%_at_50%_44%,black_38%,transparent_88%)]"
              />
            </div>

            {/* Right Player (Australia - Pat Cummins) */}
            <div className="hidden lg:block pointer-events-none select-none absolute right-0 xl:right-4 bottom-0 w-[320px] xl:w-[370px] h-[335px]">
              <MediaImage
                src="/images/players/pat-cummins.webp"
                alt="Archival photograph of Pat Cummins"
                width={480}
                height={615}
                priority
                className="w-full h-full object-cover object-top scale-105 [mask-image:radial-gradient(ellipse_68%_78%_at_50%_44%,black_38%,transparent_88%)]"
              />
            </div>

            {/* Centre Headline & CTAs */}
            <div className="relative z-10 text-center space-y-2.5 max-w-xl mx-auto pt-4 lg:pt-0">
              <div className="hidden sm:inline-flex items-center justify-center">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#EF233C] text-white text-[11px] font-bold uppercase tracking-wider shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" />
                  LIVE • SIMULATED {match?.format || 'T20'}
                </span>
              </div>

              {/* Mobile dual players */}
              <div className="flex lg:hidden items-end justify-center gap-1 -mb-5 pt-1">
                <div className="relative w-36 h-40 overflow-hidden">
                  <MediaImage
                    src="/images/players/virat-kohli.webp"
                    alt="Archival photograph of Virat Kohli"
                    width={480}
                    height={508}
                    priority
                    className="w-full h-full object-cover object-top [mask-image:radial-gradient(ellipse_70%_78%_at_50%_42%,black_42%,transparent_90%)]"
                  />
                </div>
                <div className="relative w-36 h-40 overflow-hidden">
                  <MediaImage
                    src="/images/players/pat-cummins.webp"
                    alt="Archival photograph of Pat Cummins"
                    width={480}
                    height={615}
                    priority
                    className="w-full h-full object-cover object-top [mask-image:radial-gradient(ellipse_70%_78%_at_50%_42%,black_42%,transparent_90%)]"
                  />
                </div>
              </div>

              <div className="font-display font-extrabold italic text-5xl sm:text-7xl tracking-tight leading-none drop-shadow-md">
                <span className="text-white">IND</span>{' '}
                <span className="text-[#FFC21A] mx-1">vs</span>{' '}
                <span className="text-white">AUS</span>
              </div>

              <h1 className="font-display text-2xl sm:text-[34px] font-bold tracking-tight text-white leading-tight drop-shadow">
                Every Ball. Every Moment.
              </h1>

              <p className="text-xs sm:text-sm text-slate-200 max-w-md mx-auto leading-snug">
                Experience cricket live with real-time updates, predictions and AI insights.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1.5">
                <Link
                  to="/matches/demo"
                  style={{ background: 'linear-gradient(135deg, #FFD600, #FF9800)' }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full hover:brightness-105 text-[#111D48] font-display font-bold text-base shadow-lg transition"
                >
                  <span className="w-5 h-5 rounded-full bg-slate-950 text-[#FFC21A] inline-flex items-center justify-center">
                    <Play className="w-2.5 h-2.5 fill-current ml-0.5" aria-hidden="true" />
                  </span>
                  <span className="sm:hidden">Watch Live</span>
                  <span className="hidden sm:inline">Watch Live Match</span>
                </Link>
                <Link
                  to="/matches/demo?tab=predictions"
                  className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1C124D]/85 hover:bg-[#2B1B74] border border-purple-300/45 text-white font-display font-semibold text-base backdrop-blur-sm transition"
                >
                  <BarChart3 className="w-4 h-4 text-[#FFC21A]" aria-hidden="true" />
                  Predict &amp; Compete
                </Link>
              </div>
            </div>
          </div>
        </section>

        <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 -mt-6 pb-6 space-y-3.5">
          {/* 3. WIDE SCORE CARD + WANKHEDE STADIUM PHOTO CARD */}
          <section id="live-matches" className="scroll-mt-20 grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
            <div className="lg:col-span-8 rounded-[14px] bg-white border border-[#DCE4F2] shadow-surface overflow-hidden flex flex-col justify-between">
              {loading ? (
                <div className="m-4 h-32 rounded-xl bg-slate-100 animate-pulse" aria-busy="true" />
              ) : error && !match ? (
                <div role="alert" className="text-center py-6 space-y-2">
                  <AlertCircle className="w-7 h-7 text-[#EF233C] mx-auto" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[#111D48]">{error}</p>
                  <button
                    type="button"
                    onClick={fetchAll}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111D48] text-white text-xs font-bold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Retry
                  </button>
                </div>
              ) : (
                <>
                  {/* Top metadata strip */}
                  <div className="px-4 py-2 bg-[#F8FAFF] border-b border-[#DCE4F2] flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EF233C] text-white text-[10px] font-bold uppercase tracking-wider">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" />
                      LIVE (Simulated)
                    </span>
                    <span className="hidden sm:inline text-[11px] font-medium text-[#64748B]">
                      {match?.format || 'T20'} (Simulated Match) &nbsp;|&nbsp; Match ID: {match?.matchId || 'demo'}
                    </span>
                    <Link
                      to="/matches/demo"
                      className="text-xs font-semibold text-[#007BFF] hover:underline inline-flex items-center gap-1"
                    >
                      Open Match Centre
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  {/* 3-column body: IND | AUS | Format/Venue/Connection */}
                  <div className="px-4 py-2 sm:px-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    {/* Team A (India) + Team B (Australia) */}
                    <div className="sm:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                      {/* Team A (India) */}
                      <div className="flex items-center gap-3">
                        <RoundFlag teamName={teamA} />
                        <div>
                          <p className="font-display font-bold text-base text-[#111D48] leading-none">
                            {metaA.code}
                          </p>
                          {battingA ? (
                            <div className="flex items-baseline gap-1.5 flex-wrap mt-0.5">
                              <span className="font-display text-4xl font-extrabold tabular-nums text-[#111D48] leading-none">
                                {sc.runs ?? 0}/{sc.wickets ?? 0}
                              </span>
                              <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                                ({sc.overs ?? '0.0'} Ov)
                              </span>
                            </div>
                          ) : innA ? (
                            <div className="flex items-baseline gap-1.5 flex-wrap mt-0.5">
                              <span className="font-display text-3xl font-bold tabular-nums text-[#111D48] leading-none">
                                {innA.runs}/{innA.wickets}
                              </span>
                              <span className="text-xs text-[#64748B] tabular-nums">
                                ({innA.overs} Ov)
                              </span>
                            </div>
                          ) : (
                            <span className="text-sm font-semibold text-[#64748B]">Yet to bat</span>
                          )}
                          {battingA ? (
                            <p className="text-[11px] font-medium text-[#64748B] mt-0.5 tabular-nums">
                              CRR: <strong className="text-[#111D48]">{Number(sc.runRate ?? 0).toFixed(2)}</strong>
                            </p>
                          ) : null}
                        </div>
                      </div>

                      {/* Team B (Australia) */}
                      <div className="flex items-center justify-between sm:justify-end gap-3 sm:pr-3">
                        <div className="sm:text-right">
                          <p className="font-display font-bold text-base text-[#111D48] leading-none">
                            {metaB.code}
                          </p>
                          {battingB ? (
                            <div className="flex items-baseline sm:justify-end gap-1.5 flex-wrap mt-0.5">
                              <span className="font-display text-4xl font-extrabold tabular-nums text-[#111D48] leading-none">
                                {sc.runs ?? 0}/{sc.wickets ?? 0}
                              </span>
                              <span className="text-xs font-semibold text-[#64748B] tabular-nums">
                                ({sc.overs ?? '0.0'} Ov)
                              </span>
                            </div>
                          ) : innB ? (
                            <div className="flex items-baseline sm:justify-end gap-1.5 flex-wrap mt-0.5">
                              <span className="font-display text-3xl font-bold tabular-nums text-[#111D48] leading-none">
                                {innB.runs}/{innB.wickets}
                              </span>
                              <span className="text-xs text-[#64748B] tabular-nums">
                                ({innB.overs} Ov)
                              </span>
                            </div>
                          ) : (
                            <span className="text-base font-bold text-[#111D48] mt-1 block">
                              Yet to bat
                            </span>
                          )}
                          {battingB ? (
                            <p className="text-[11px] font-medium text-[#64748B] mt-0.5 tabular-nums">
                              CRR: <strong className="text-[#111D48]">{Number(sc.runRate ?? 0).toFixed(2)}</strong>
                            </p>
                          ) : null}
                        </div>
                        <RoundFlag teamName={teamB} />
                      </div>
                    </div>

                    {/* Right Metadata Column (Format, Venue, Connection) */}
                    <div className="hidden sm:flex sm:col-span-4 border-l border-[#DCE4F2] pl-4 flex-col gap-1.5 text-[11px] text-[#64748B]">
                      <div className="flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5 text-[#FFB800] shrink-0" aria-hidden="true" />
                        <span>Format: <strong className="text-[#111D48]">{match?.format || 'T20'}</strong></span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#FFB800] shrink-0 mt-0.5" aria-hidden="true" />
                        <span className="leading-tight">
                          Venue: <strong className="text-[#111D48]">{match?.venue || 'Wankhede Stadium, Mumbai'}</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Wifi className="w-3.5 h-3.5 text-[#00BFA6] shrink-0" aria-hidden="true" />
                        <span>
                          Connection:{' '}
                          <strong className="text-[#111D48] capitalize">{wsStatus || 'Live'}</strong>
                        </span>
                        <span
                          className={`w-2 h-2 rounded-full ${
                            wsStatus === 'live' ? 'bg-[#00BFA6]' : 'bg-[#FFB800]'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>

                  {/* This Over */}
                  <div className="px-4 py-2 sm:px-5 border-t border-[#DCE4F2] bg-[#F8FAFF]/60 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-medium text-[#64748B] mr-1">This Over:</span>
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
                    {match?.lastResult ? (
                      <span className="text-[11px] font-medium text-[#64748B]">
                        Prev: {match.lastResult}
                      </span>
                    ) : null}
                  </div>
                </>
              )}
            </div>

            {/* Wankhede Stadium Photo Card (Desktop & Tablet) */}
            <Link
              to="/matches/demo"
              className="hidden sm:block lg:col-span-4 relative rounded-[14px] overflow-hidden border border-slate-200 shadow-surface h-[156px] group"
            >
              <MediaImage
                src="/images/stadiums/wankhede-panorama.webp"
                alt="Wankhede Stadium, Mumbai"
                width={1280}
                height={960}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 text-white">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <MapPin className="w-4 h-4 text-[#FFC21A] shrink-0" aria-hidden="true" />
                  {match?.venue || 'Wankhede Stadium, Mumbai'}
                </span>
              </div>
            </Link>
          </section>

          {/* 4A. DESKTOP FOUR COLOURED SHORTCUT TILES */}
          <section className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {SHORTCUT_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.title}
                  to={tile.to}
                  style={{ background: tile.gradient }}
                  className="rounded-[14px] text-white px-5 py-3.5 shadow-surface hover:brightness-110 transition flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                      <Icon className={`w-5 h-5 ${tile.desktopIconClass}`} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-display font-bold text-lg leading-tight">{tile.title}</h2>
                      <p className="text-[11px] text-white/90 truncate">{tile.subtitle}</p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-white/90 group-hover:translate-x-0.5 transition-transform shrink-0" aria-hidden="true" />
                </Link>
              );
            })}
          </section>

          {/* 4B. MOBILE FOUR WHITE SHORTCUT TILES IN ONE ROW */}
          <section className="grid sm:hidden grid-cols-4 gap-2">
            {SHORTCUT_TILES.map((tile) => {
              const Icon = tile.icon;
              return (
                <Link
                  key={tile.title}
                  to={tile.to}
                  className="rounded-[14px] bg-white border border-slate-200/80 shadow-surface py-2.5 px-1 flex flex-col items-center justify-center gap-1 text-center"
                >
                  <Icon className="w-5 h-5" style={{ color: tile.iconColor }} aria-hidden="true" />
                  <span className="text-[10px] font-semibold text-slate-800 leading-tight truncate max-w-full">
                    {tile.title}
                  </span>
                </Link>
              );
            })}
          </section>

          {/* 5. THREE COLUMNS: TOP PERFORMERS | PREDICT NEXT OVER | ASK THE MATCH */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Column 1: Top Performers */}
            <div className="lg:col-span-4 rounded-[14px] bg-white border border-slate-200/80 shadow-surface overflow-hidden flex flex-col">
              <div className="px-4 py-3 bg-[#101A5C] text-white flex items-center justify-between gap-2">
                <h2 className="font-display font-bold text-base flex items-center gap-2">
                  <Star className="w-4 h-4 text-[#FFC21A] fill-[#FFC21A]" aria-hidden="true" />
                  Top Performers
                </h2>
                <Link
                  to="/matches/demo?tab=scorecard"
                  className="text-xs font-medium text-slate-200 hover:text-white inline-flex items-center gap-1"
                >
                  View All <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </Link>
              </div>

              <div className="px-4 py-2 flex-1 flex flex-col justify-evenly divide-y divide-[#DCE4F2]">
                {topScorer ? (
                  <div className="py-2.5 flex items-center gap-3.5">
                    <PlayerPortrait name={topScorer.name} team={topScorer.team} size="xl" />
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#111D48] truncate">
                        {topScorer.name}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Top Scorer ({getTeamMeta(topScorer.team).code})
                      </p>
                      <p className="font-display font-bold text-2xl text-[#111D48] tabular-nums leading-tight mt-0.5">
                        {topScorer.runs}{' '}
                        <span className="text-xs font-normal text-[#64748B]">({topScorer.balls})</span>
                      </p>
                      <p className="text-[11px] text-[#64748B] tabular-nums">
                        4s: {topScorer.fours} | 6s: {topScorer.sixes} | SR:{' '}
                        {topScorer.balls > 0
                          ? ((topScorer.runs / topScorer.balls) * 100).toFixed(1)
                          : '0.0'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="py-4 text-center text-xs text-slate-400">
                    Waiting for batters
                  </div>
                )}

                {topBowler ? (
                  <div className="py-2.5 flex items-center gap-3.5">
                    <PlayerPortrait name={topBowler.name} team={topBowler.team} size="xl" />
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#111D48] truncate">
                        {topBowler.name}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Leading Wicket-Taker ({getTeamMeta(topBowler.team).code})
                      </p>
                      <p className="font-display font-bold text-2xl text-[#111D48] tabular-nums leading-tight mt-0.5">
                        {topBowler.wickets}/{topBowler.runsConceded}{' '}
                        <span className="text-xs font-normal text-[#64748B]">({topBowler.overs})</span>
                      </p>
                      <p className="text-[11px] text-[#64748B] tabular-nums">
                        Econ: {Number(topBowler.economy ?? 0).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="py-4 text-center text-xs text-slate-400">
                    Waiting for bowlers
                  </div>
                )}
              </div>
            </div>

            {/* Column 2: Predict Next Over! Purple Card with Trophy */}
            <div className="lg:col-span-4 relative rounded-[14px] overflow-hidden bg-gradient-to-r from-[#101A5C] via-[#25156B] to-[#5B21B6] text-white shadow-surface p-4 flex flex-col justify-between gap-2.5">
              <MediaImage
                src="/images/trophies/cricket-trophy-banner.jpg"
                alt="Cricket Championship Trophy"
                width={800}
                height={600}
                className="pointer-events-none select-none hidden sm:block absolute left-0 bottom-0 w-40 h-full object-cover object-center opacity-95 [mask-image:linear-gradient(to_right,black_55%,transparent_100%)]"
              />

              <div className="relative sm:pl-32 text-center space-y-0.5">
                <h2 className="font-display text-2xl font-bold text-white leading-tight">
                  Predict <span className="text-[#FFC21A]">Next Over!</span>
                </h2>
                <p className="text-xs text-slate-200">
                  How many runs will be scored in{' '}
                  <strong className="text-white">Over {targetOver}</strong>?
                </p>
              </div>

              {allOversStarted ? (
                <div className="relative sm:pl-32 rounded-xl bg-white/15 border border-white/25 p-3 text-center text-xs">
                  All overs started in this innings. Next window opens next innings.
                </div>
              ) : existingPred ? (
                <div className="relative sm:pl-32 rounded-xl bg-white/15 border border-[#FFC21A]/60 p-3 text-center text-xs">
                  Locked in <strong className="text-[#FFC21A]">{existingPred.bucket}</strong> for
                  Over {targetOver} (+10 exact / +3 adjacent)
                </div>
              ) : (
                <div className="relative sm:pl-32 space-y-2.5">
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
                              ? 'bg-[#FFC21A] text-slate-950 font-extrabold shadow-md ring-2 ring-white'
                              : 'bg-white text-slate-900 font-bold hover:bg-slate-100'
                          }`}
                        >
                          <span className="block text-base tabular-nums leading-none">{b.label}</span>
                          <span className="block text-[10px] opacity-75 mt-0.5">{b.sub}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={submittingPred}
                    onClick={handleHomePredict}
                    className="w-full py-2.5 rounded-full bg-[#FFC21A] hover:bg-amber-300 text-slate-950 font-display font-bold text-sm shadow-md transition disabled:opacity-50"
                  >
                    {submittingPred
                      ? 'Submitting…'
                      : user
                      ? 'Submit Prediction →'
                      : 'Submit Prediction →'}
                  </button>
                </div>
              )}
            </div>

            {/* Column 3: Ask the Match */}
            <div className="lg:col-span-4 rounded-[14px] bg-white border border-slate-200/80 shadow-surface p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                  <Bot className="w-5 h-5 text-[#1268E0]" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display font-bold text-base text-slate-900 leading-tight">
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
                  placeholder="Ask a question about the match..."
                  maxLength={300}
                  className="flex-1 min-w-0 rounded-full bg-[#F8FAFF] border border-[#DCE4F2] px-3.5 py-2 text-xs text-[#111D48] placeholder:text-slate-400 focus:border-[#007BFF] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={askLoading || !askInput.trim()}
                  aria-label="Ask AI"
                  className="w-9 h-9 rounded-full bg-[#007BFF] hover:bg-blue-700 text-white inline-flex items-center justify-center shrink-0 disabled:opacity-40 transition"
                >
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              {askAnswer ? (
                <div className="rounded-xl bg-[#F8FAFF] border border-[#DCE4F2] p-2.5 text-[11px] text-slate-700 leading-snug">
                  <strong className="text-[#111D48] block mb-0.5">{askAnswer.question}</strong>
                  <span>{askAnswer.answer}</span>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-[#111D48]">Suggested Questions:</span>
                <div className="space-y-1.5">
                  {AI_CHIPS.map((c) => {
                    const ChipIcon = c.icon;
                    return (
                      <button
                        key={c.label}
                        type="button"
                        disabled={askLoading}
                        onClick={() => handleHomeAsk(c.q)}
                        className="w-full px-3 py-1.5 rounded-full border border-[#DCE4F2] bg-[#F8FAFF] hover:border-[#007BFF] hover:bg-blue-50/50 text-[11px] font-medium text-[#111D48] transition flex items-center gap-2 text-left"
                      >
                        <ChipIcon className={`w-3.5 h-3.5 shrink-0 ${c.iconColor}`} aria-hidden="true" />
                        <span className="truncate">{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 6. LATEST MATCH HIGHLIGHTS (3-column wide editorial cards) */}
          <section className="rounded-[14px] bg-white border border-[#DCE4F2] shadow-surface p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-xl text-[#111D48] flex items-center gap-2">
                <Clapperboard className="w-5 h-5 text-[#111D48]" aria-hidden="true" />
                Latest Highlights
              </h2>

              <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter highlights">
                {HIGHLIGHT_FILTERS.map((filter) => {
                  const active = highlightFilter === filter;
                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setHighlightFilter(filter)}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${
                        active
                          ? 'bg-[#007BFF] text-white shadow-sm'
                          : 'bg-[#F1F5FF] text-[#64748B] hover:text-[#111D48]'
                      }`}
                    >
                      {filter}
                    </button>
                  );
                })}
              </div>
            </div>

            {(() => {
              const recent = [...(match?.recentBalls || [])].reverse();
              const boundaryBalls = recent.filter((b) => b.outcome === '4' || b.outcome === '6');
              const wicketBalls = recent.filter((b) => b.isWicket);
              const b1 = boundaryBalls[0];
              const w1 = wicketBalls[0];

              const allCards = [
                {
                  category: 'Boundaries',
                  img: '/images/highlights/batting-action.webp',
                  alt: 'Archival cricket batting action photograph',
                  badge: 'BOUNDARY',
                  badgeColor: 'bg-[#007BFF] text-white',
                  title: b1
                    ? `${b1.batter} smashes a ${b1.outcome === '6' ? 'SIX' : 'FOUR'} off ${b1.bowler}!`
                    : `${topScorer?.name || 'India'} sets the tempo at the crease`,
                  desc: b1
                    ? b1.aiCommentary || b1.commentary || `${b1.batter} finds the fence in Over ${b1.over - 1}.${b1.legalBallNumberInOver || 1} to keep the run rate moving.`
                    : `Live batting momentum at ${Number(sc.runRate ?? 0).toFixed(2)} runs per over in ${match?.format || 'T20'} play.`,
                  footer: b1
                    ? `Over ${b1.over - 1}.${b1.legalBallNumberInOver || 1}  •  Score: ${sc.runs ?? 0}/${sc.wickets ?? 0}`
                    : `${sc.battingTeam || 'IND'}: ${sc.runs ?? 0}/${sc.wickets ?? 0} (${sc.overs ?? '0.0'} Ov)`
                },
                {
                  category: 'Wickets',
                  img: '/images/highlights/bowling-action.webp',
                  alt: 'Archival cricket bowling action photograph',
                  badge: 'WICKET',
                  badgeColor: 'bg-[#EF233C] text-white',
                  title: w1
                    ? `${w1.bowler} strikes! ${w1.batter} departs!`
                    : topBowler
                    ? `${topBowler.name} leads the attack (${topBowler.wickets}/${topBowler.runsConceded})`
                    : 'Bowlers hunting the next breakthrough',
                  desc: w1
                    ? w1.aiCommentary || w1.commentary || `Key breakthrough by ${w1.bowler} in Over ${w1.over - 1}.${w1.legalBallNumberInOver || 1}.`
                    : topBowler
                    ? `${topBowler.name} has bowled ${topBowler.overs} overs at an economy of ${Number(topBowler.economy ?? 0).toFixed(2)}.`
                    : 'Every wicket breakthrough and key spell updates live from the database.',
                  footer: w1
                    ? `Over ${w1.over - 1}.${w1.legalBallNumberInOver || 1}  •  Wicket`
                    : `Innings ${match?.innings || 1}  •  ${sc.overs ?? '0.0'} Ov`
                },
                {
                  category: 'Top Performances',
                  img: '/images/stadiums/wankhede-panorama.webp',
                  alt: 'Archival Wankhede Stadium cricket photograph',
                  badge: 'TOP PERFORMANCE',
                  badgeColor: 'bg-[#00BFA6] text-white',
                  title: topScorer
                    ? `${topScorer.name} — ${topScorer.runs} (${topScorer.balls})`
                    : 'Top Batting Performance',
                  desc: topScorer
                    ? `Leading the innings with ${topScorer.fours} fours and ${topScorer.sixes} sixes at a strike rate of ${topScorer.balls > 0 ? ((topScorer.runs / topScorer.balls) * 100).toFixed(1) : '0.0'}.`
                    : 'Top batter and bowler statistics update dynamically after every delivery.',
                  footer: topScorer
                    ? `${getTeamMeta(topScorer.team).name}  •  SR: ${topScorer.balls > 0 ? ((topScorer.runs / topScorer.balls) * 100).toFixed(1) : '0.0'}`
                    : 'Live Scorecard'
                },
                {
                  category: 'Innings Summary',
                  img: '/images/highlights/match-action.webp',
                  alt: 'Archival cricket match action photograph',
                  badge: 'INNINGS SUMMARY',
                  badgeColor: 'bg-[#9C27D9] text-white',
                  title:
                    match?.inningsSummaries?.[0]?.headline ||
                    `${sc.battingTeam || metaA.code} ${sc.runs ?? 0}/${sc.wickets ?? 0} (${sc.overs ?? '0.0'} Ov)`,
                  desc:
                    match?.inningsSummaries?.[0]?.highlights?.[0] ||
                    `Current Run Rate: ${Number(sc.runRate ?? 0).toFixed(2)}. ${sc.target ? `Target: ${sc.target}.` : 'First innings in progress.'}`,
                  footer: `Innings ${match?.innings || 1}  •  CRR ${Number(sc.runRate ?? 0).toFixed(2)}`
                },
                {
                  category: 'Results',
                  isDualFlag: true,
                  badge: 'MATCH RESULT',
                  badgeColor: 'bg-[#EF233C] text-white',
                  title: match?.lastResult || `${metaA.code} vs ${metaB.code} — Live Cycle`,
                  desc: match?.lastResult
                    ? `Previous simulated T20 cycle result at ${match?.venue || 'Wankhede Stadium, Mumbai'}. New cycles begin automatically.`
                    : `Continuous simulated T20 match between ${metaA.name} and ${metaB.name} at ${match?.venue || 'Wankhede Stadium, Mumbai'}.`,
                  footer: `${match?.format || 'T20'}  •  Simulated Match`
                }
              ];

              const visibleCards = (
                highlightFilter === 'All'
                  ? allCards.slice(0, 3)
                  : allCards.filter((c) => c.category === highlightFilter)
              );

              return (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {visibleCards.map((card, idx) => (
                    <Link
                      key={`${card.badge}-${idx}`}
                      to="/matches/demo?tab=commentary"
                      className="group rounded-2xl border border-[#DCE4F2] overflow-hidden bg-[#F8FAFF] hover:border-[#007BFF] shadow-sm transition flex flex-col"
                    >
                      <div className="relative h-40 sm:h-44 overflow-hidden bg-[#111D48]">
                        {card.isDualFlag ? (
                          <div className="w-full h-full relative flex items-center justify-center gap-5">
                            <MediaImage
                              src="/images/stadiums/wankhede-night.webp"
                              alt=""
                              width={1400}
                              height={1050}
                              className="absolute inset-0 w-full h-full object-cover opacity-35"
                            />
                            <RoundFlag teamName={teamA} />
                            <span className="relative text-white/60 font-bold text-sm">|</span>
                            <RoundFlag teamName={teamB} />
                          </div>
                        ) : (
                          <>
                            <MediaImage
                              src={card.img}
                              alt={card.alt}
                              width={800}
                              height={520}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#111D48]/85 via-transparent to-transparent" />
                          </>
                        )}
                        <span
                          className={`absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${card.badgeColor}`}
                        >
                          {card.badge}
                        </span>
                        <span className="absolute bottom-2.5 right-3 text-[10px] text-white/80">
                          Archival photo
                        </span>
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-2 bg-white">
                        <div className="space-y-1">
                          <h3 className="font-display font-bold text-base text-[#111D48] leading-snug line-clamp-2">
                            {card.title}
                          </h3>
                          <p className="text-xs text-[#64748B] leading-relaxed line-clamp-2">
                            {card.desc}
                          </p>
                        </div>
                        <p className="text-[11px] font-medium text-[#64748B] pt-2 border-t border-[#DCE4F2]/70 truncate">
                          {card.footer}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              );
            })()}
          </section>
        </div>
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
