import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Medal,
  RefreshCw,
  Shield,
  Sparkles,
  Trophy,
  WifiOff,
  XCircle,
  Zap
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { MediaImage, TeamFlag } from '../components/CricketAssets.jsx';
import { getTeamMeta, parseTeams } from '../utils/format.js';

const BUCKET_OPTIONS = [
  {
    value: '0-5',
    title: '0–5',
    unit: 'Runs',
    subtitle: 'Tight bowling / wickets',
    badge: 'Low Scoring',
    icon: Shield
  },
  {
    value: '6-10',
    title: '6–10',
    unit: 'Runs',
    subtitle: 'Balanced run rate',
    badge: 'Steady Over',
    icon: Zap
  },
  {
    value: '11+',
    title: '11+',
    unit: 'Runs',
    subtitle: 'Boundaries & big hits',
    badge: 'Power Over',
    icon: Flame
  }
];

export function PredictionsPage() {
  const { user } = useAuth();
  const { notify } = useToast();

  const [match, setMatch] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [myPredictions, setMyPredictions] = useState([]);
  const [lastSeq, setLastSeq] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedBucket, setSelectedBucket] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [submitFeedback, setSubmitFeedback] = useState(null);
  const [latestReveal, setLatestReveal] = useState(null);
  const [matchFinishedMsg, setMatchFinishedMsg] = useState(null);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [matchRes, lbRes, predRes] = await Promise.all([
        api.getMatch('demo'),
        api.getLeaderboard('demo').catch(() => ({ leaderboard: [] })),
        user ? api.getMyPredictions('demo').catch(() => ({ predictions: [] })) : Promise.resolve({ predictions: [] })
      ]);
      if (matchRes?.match) {
        setMatch(matchRes.match);
        setLastSeq(matchRes.match.lastSeq || 0);
      }
      setLeaderboard(lbRes?.leaderboard || []);
      setMyPredictions(predRes?.predictions || []);
    } catch (err) {
      setError(err.message || 'Unable to load live prediction data.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleBall = useCallback(
    (msg) => {
      const incoming = msg.ball;
      if (!incoming) return;
      setLastSeq((prev) => Math.max(prev, msg.seq));

      let needsRefresh = false;
      setMatch((prev) => {
        if (!prev) return prev;
        const nextCycle = msg.predictionWindow?.cycleNumber ?? incoming.cycleNumber ?? prev.cycleNumber;
        const nextInnings = msg.predictionWindow?.innings ?? incoming.innings ?? prev.innings;
        if (nextCycle !== prev.cycleNumber || nextInnings !== prev.innings) {
          needsRefresh = true;
        }
        return {
          ...prev,
          lastSeq: Math.max(prev.lastSeq || 0, msg.seq),
          cycleNumber: nextCycle,
          innings: nextInnings,
          startedOver: msg.predictionWindow?.lockedUpToOver ?? prev.startedOver,
          scorecard: msg.scorecard || incoming.snapshot || prev.scorecard,
          predictionWindow: msg.predictionWindow || prev.predictionWindow,
          lastResult: incoming.resultText || prev.lastResult
        };
      });

      if (!msg.replayed) {
        if (incoming.matchEnded) {
          setMatchFinishedMsg(incoming.resultText || 'Match completed — next simulated cycle starting.');
        } else {
          setMatchFinishedMsg(null);
        }
      }

      if (needsRefresh && !msg.replayed) {
        api.getMatch('demo').then((res) => res?.match && setMatch(res.match)).catch(() => {});
        if (user) {
          api.getMyPredictions('demo').then((res) => setMyPredictions(res.predictions || [])).catch(() => {});
        }
      }
    },
    [user]
  );

  const handleLeaderboard = useCallback((msg) => {
    if (Array.isArray(msg.leaderboard)) {
      setLeaderboard(msg.leaderboard);
    }
  }, []);

  const handlePredictionEvent = useCallback(
    (msg) => {
      if (msg.type === 'prediction_open') {
        setMatch((prev) =>
          prev
            ? {
                ...prev,
                predictionWindow: {
                  ...(prev.predictionWindow || {}),
                  cycleNumber: msg.cycleNumber,
                  innings: msg.innings,
                  openOver: msg.over,
                  status: 'open'
                }
              }
            : prev
        );
      } else if (msg.type === 'prediction_locked') {
        setMatch((prev) =>
          prev
            ? {
                ...prev,
                startedOver: Math.max(prev.startedOver || 0, msg.over || 0),
                predictionWindow: {
                  ...(prev.predictionWindow || {}),
                  lockedUpToOver: Math.max(prev.predictionWindow?.lockedUpToOver || 0, msg.over || 0),
                  openOver: (msg.over || 0) + 1
                }
              }
            : prev
        );
      } else if (msg.type === 'prediction_result') {
        if (user) {
          api
            .getMyPredictions('demo')
            .then((res) => setMyPredictions(res.predictions || []))
            .catch(() => {});
          const mine = (msg.results || []).find((r) => r.userId === user.id);
          if (mine) {
            setLatestReveal({
              innings: msg.innings,
              over: msg.over,
              predictedBucket: mine.predictedBucket,
              actualRuns: mine.actualRuns,
              actualBucket: mine.actualBucket,
              status: mine.status,
              pointsAwarded: mine.pointsAwarded
            });
            if (mine.status === 'void') {
              notify(`Over ${msg.over} prediction voided (incomplete over).`, 'info');
            } else {
              notify(
                `Over ${msg.over} settled: +${mine.pointsAwarded} pts (${mine.actualRuns} runs)`,
                mine.pointsAwarded > 0 ? 'success' : 'warning'
              );
            }
          }
        }
      }
    },
    [notify, user]
  );

  const handleSync = useCallback(() => {
    loadAll();
  }, [loadAll]);

  const { status: wsStatus, replayedCount } = useMatchSocket({
    matchId: 'demo',
    initialSeq: lastSeq,
    enabled: !loading && !error && Boolean(match),
    onBall: handleBall,
    onLeaderboard: handleLeaderboard,
    onPredictionEvent: handlePredictionEvent,
    onSync: handleSync
  });

  const sc = match?.scorecard || {};
  const [teamA, teamB] = match ? parseTeams(match.title) : ['India', 'Australia'];
  const battingTeam = sc.battingTeam || teamA;
  const bowlingTeam =
    String(battingTeam).toLowerCase() === String(teamA).toLowerCase() ? teamB : teamA;
  const bowlingMeta = getTeamMeta(bowlingTeam);
  const legalBallsInCurrentOver = Number(match?.legalBallsInOver ?? 0);
  const overProgressRatio = Math.min(1, Math.max(0, legalBallsInCurrentOver / 6));
  const ringCircumference = 2 * Math.PI * 18;
  const ringOffset = ringCircumference * (1 - overProgressRatio);

  const window = match?.predictionWindow || {
    cycleNumber: match?.cycleNumber || 1,
    innings: match?.innings || 1,
    openOver: (match?.startedOver || 0) + 1,
    oversPerInnings: match?.oversPerInnings || 20
  };

  const targetOver = Math.min(window.openOver, window.oversPerInnings);
  const noOpenPrediction = window.openOver > window.oversPerInnings;

  const existingForOpenOver = myPredictions.find(
    (p) =>
      p.cycleNumber === window.cycleNumber &&
      p.innings === window.innings &&
      p.over === targetOver
  );

  async function handleConfirmPick() {
    if (
      !user ||
      !selectedBucket ||
      submitting ||
      submitLockRef.current ||
      existingForOpenOver ||
      noOpenPrediction
    ) {
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    setSubmitFeedback(null);

    try {
      const res = await api.submitPrediction('demo', {
        innings: window.innings,
        over: targetOver,
        bucket: selectedBucket
      });
      if (res?.prediction) {
        setMyPredictions((prev) => {
          if (prev.some((p) => p.id === res.prediction.id)) return prev;
          return [res.prediction, ...prev];
        });
      }
      setSelectedBucket(null);
      setSubmitFeedback({
        type: 'success',
        text: `Your pick (${res?.prediction?.bucket || selectedBucket}) is locked for Over ${targetOver}!`
      });
      notify(`Locked in "${selectedBucket}" for Over ${targetOver}!`, 'success');
    } catch (err) {
      setSubmitFeedback({
        type: 'error',
        text: err.message || 'Could not lock prediction.'
      });
      notify(err.message || 'Prediction could not be saved.', 'error');
      // Always restore authoritative server state on failure or late submission
      await Promise.all([
        api.getMatch('demo').then((r) => r?.match && setMatch(r.match)).catch(() => {}),
        api.getMyPredictions('demo').then((r) => setMyPredictions(r.predictions || [])).catch(() => {})
      ]);
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  }

  // Compute real user points, rank, and hits from backend data only
  const myLbEntry = user ? leaderboard.find((e) => e.userId === user.id) : null;
  const computedPoints = myLbEntry
    ? myLbEntry.points
    : myPredictions.reduce((sum, p) => sum + (p.pointsAwarded || 0), 0);
  const myExactHits = myLbEntry
    ? myLbEntry.exactHits
    : myPredictions.filter((p) => p.pointsAwarded === 10).length;
  const myAdjHits = myLbEntry
    ? myLbEntry.adjacentHits
    : myPredictions.filter((p) => p.pointsAwarded === 3).length;

  const isDisconnected = wsStatus === 'offline' || wsStatus === 'reconnecting';

  return (
    <div className="min-h-screen bg-[#F1F5FF] text-[#111D48] flex flex-col overflow-x-hidden">
      <Navbar wsStatus={wsStatus} replayedCount={replayedCount} />

      {/* 1. STICKY MINI SCOREBOARD */}
      <div
        role="region"
        aria-label="Live mini scoreboard"
        className="sticky top-14 z-30 bg-[#111D48] text-white border-b border-[#1E2E6B] shadow-md"
      >
        <div className="max-w-6xl mx-auto px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EF233C] text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none" aria-hidden="true" />
              LIVE
            </span>
            <TeamFlag teamName={battingTeam} size="sm" />
            <span className="font-display font-bold text-sm sm:text-base tabular-nums truncate">
              {getTeamMeta(battingTeam).code} {sc.runs ?? 0}/{sc.wickets ?? 0}{' '}
              <span className="text-slate-200 font-normal text-xs">({sc.overs ?? '0.0'} ov)</span>
            </span>
            <span className="text-slate-400 hidden sm:inline" aria-hidden="true">vs</span>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-200">
              <TeamFlag teamName={bowlingTeam} size="sm" />
              {bowlingMeta.code}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {sc.target ? (
              <span className="hidden sm:inline font-mono text-[11px] text-[#FFD600] tabular-nums">
                Target {sc.target}
              </span>
            ) : null}
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                wsStatus === 'live'
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                  : wsStatus === 'reconnecting' || wsStatus === 'connecting'
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                  : 'bg-red-500/20 border-red-400/40 text-red-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  wsStatus === 'live'
                    ? 'bg-[#00BFA6]'
                    : wsStatus === 'reconnecting' || wsStatus === 'connecting'
                    ? 'bg-[#FFB800]'
                    : 'bg-[#EF233C]'
                }`}
                aria-hidden="true"
              />
              {wsStatus === 'live' ? 'Live' : wsStatus === 'reconnecting' ? 'Reconnecting' : wsStatus === 'connecting' ? 'Connecting' : 'Offline'}
            </span>
          </div>
        </div>
      </div>

      <main id="main-content" className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-5 py-5 pb-36 md:pb-10 space-y-5">
        {/* Disconnected Banner */}
        {isDisconnected && !loading && !error ? (
          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 flex items-center gap-2 text-xs font-semibold text-amber-900"
          >
            <WifiOff className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            {wsStatus === 'offline'
              ? 'You are offline. Prediction state will resync automatically when you reconnect.'
              : 'Reconnecting to live stream — resyncing open prediction window…'}
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading predictions">
            <div className="h-64 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 h-56 rounded-[14px] bg-white border border-[#DCE4F2] animate-pulse" />
              <div className="lg:col-span-5 h-56 rounded-[14px] bg-white border border-[#DCE4F2] animate-pulse" />
            </div>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-[16px] border border-red-200 bg-white p-10 text-center space-y-3 shadow-surface"
          >
            <AlertCircle className="w-9 h-9 text-[#EF233C] mx-auto" aria-hidden="true" />
            <h1 className="font-display text-xl font-bold text-[#111D48]">Unable to load predictions</h1>
            <p className="text-xs text-[#334155] max-w-md mx-auto">{error}</p>
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#007BFF] hover:bg-blue-700 text-white text-xs font-bold transition"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* 2. HERO STRIP WITH LICENSED STADIUM PHOTO & DARK OVERLAY */}
            <section className="relative rounded-[16px] overflow-hidden bg-[#0B1220] text-white shadow-broadcast border border-[#1E2E6B]">
              <MediaImage
                src="/images/stadiums/wankhede-night.webp"
                alt="Archival night photograph of Wankhede Stadium, Mumbai"
                width={1400}
                height={1050}
                priority
                className="absolute inset-0 w-full h-full object-cover opacity-35"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0B1220]/95 via-[#111D48]/85 to-[#0047D9]/75" />

              <div className="relative p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#FFD600]">
                    <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                    Simulated T20 · Match-Day Game
                  </span>
                  <h1 className="font-display font-extrabold text-2xl sm:text-4xl tracking-tight text-white">
                    Call the next moment
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 backdrop-blur-sm">
                    <span className="block text-[10px] uppercase tracking-wider text-slate-200">My Points</span>
                    <span className="font-display font-bold text-xl text-[#FFD600] tabular-nums">
                      {user ? `${computedPoints} pts` : '—'}
                    </span>
                  </div>
                  <div className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 backdrop-blur-sm">
                    <span className="block text-[10px] uppercase tracking-wider text-slate-200">My Rank</span>
                    <span className="font-display font-bold text-xl text-white tabular-nums">
                      {user ? (myLbEntry ? `#${myLbEntry.rank}` : 'Unranked') : '—'}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Match Finished Notice */}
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
                  New simulated match cycle opening automatically
                </span>
              </div>
            ) : null}

            {/* 4. RESULT REVEAL CARD */}
            {latestReveal ? (
              <section
                aria-label="Latest prediction result"
                role="status"
                className={`rounded-[16px] border p-4 shadow-surface flex flex-wrap items-center justify-between gap-3 ${
                  latestReveal.status === 'void'
                    ? 'bg-slate-50 border-slate-300 text-[#111D48]'
                    : latestReveal.pointsAwarded > 0
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950 animate-score-pop motion-reduce:animate-none'
                    : 'bg-red-50 border-red-200 text-red-950'
                }`}
              >
                <div className="flex items-center gap-3">
                  {latestReveal.status === 'void' ? (
                    <Clock className="w-6 h-6 text-slate-600 shrink-0" aria-hidden="true" />
                  ) : latestReveal.pointsAwarded > 0 ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" aria-hidden="true" />
                  ) : (
                    <XCircle className="w-6 h-6 text-[#EF233C] shrink-0" aria-hidden="true" />
                  )}
                  <div>
                    <p className="font-display font-bold text-base leading-tight">
                      {latestReveal.status === 'void'
                        ? `Innings ${latestReveal.innings} · Over ${latestReveal.over} Voided`
                        : latestReveal.pointsAwarded === 10
                        ? `Exact Hit! +10 pts on Over ${latestReveal.over}`
                        : latestReveal.pointsAwarded === 3
                        ? `Close! Adjacent Bucket +3 pts on Over ${latestReveal.over}`
                        : `Incorrect on Over ${latestReveal.over} (+0 pts)`}
                    </p>
                    <p className="text-xs mt-0.5">
                      Your pick: <strong>{latestReveal.predictedBucket}</strong> · Actual:{' '}
                      <strong>
                        {latestReveal.actualRuns} runs ({latestReveal.actualBucket})
                      </strong>
                    </p>
                  </div>
                </div>
                <span className="font-display font-extrabold text-xl tabular-nums">
                  +{latestReveal.pointsAwarded} pts
                </span>
              </section>
            ) : null}

            {/* DESKTOP 2-COLUMN LAYOUT (Prediction + History Left | Leaderboard Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left 7 cols: Main Prediction Card + My Predictions Timeline */}
              <div className="lg:col-span-7 space-y-5 min-w-0">
                {/* 3. MAIN PREDICTION CARD */}
                <section
                  aria-label="Open over prediction"
                  className="relative rounded-[16px] overflow-hidden text-white shadow-broadcast border border-[#0047D9]/40"
                  style={{ background: 'linear-gradient(135deg, #009DFF 0%, #0047D9 55%, #111D48 100%)' }}
                >
                  <div className="relative p-5 sm:p-6 space-y-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-bold uppercase tracking-wider text-[#FFD600]">
                            <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                            Over {targetOver} · Innings {window.innings}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                              noOpenPrediction
                                ? 'bg-slate-900/60 border-white/25 text-slate-200'
                                : 'bg-[#00BFA6]/25 border-[#00BFA6] text-white'
                            }`}
                          >
                            {noOpenPrediction ? (
                              <>
                                <Lock className="w-3 h-3" aria-hidden="true" /> Closed
                              </>
                            ) : (
                              <>
                                <span className="w-1.5 h-1.5 rounded-full bg-[#FFD600] animate-pulse motion-reduce:animate-none" aria-hidden="true" />
                                Open
                              </>
                            )}
                          </span>
                        </div>
                        <h2 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight leading-tight">
                          How many runs will be scored in Over {targetOver}?
                        </h2>
                        <p className="text-xs text-blue-100 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#FFD600] shrink-0" aria-hidden="true" />
                          {noOpenPrediction
                            ? 'Next prediction coming soon'
                            : `Locks on 1st ball of Over ${targetOver} · +10 exact / +3 adjacent`}
                        </p>
                      </div>

                      {/* Over Progress Countdown Ring (legal balls bowled in current over) */}
                      <div className="shrink-0 flex flex-col items-center gap-1" aria-label={`Over progress: ${legalBallsInCurrentOver} of 6 balls`}>
                        <svg width="48" height="48" viewBox="0 0 48 48" className="-rotate-90">
                          <circle cx="24" cy="24" r="18" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="4" />
                          <circle
                            cx="24"
                            cy="24"
                            r="18"
                            fill="none"
                            stroke="#FFD600"
                            strokeWidth="4"
                            strokeLinecap="round"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringOffset}
                            className="transition-all duration-300 motion-reduce:transition-none"
                          />
                        </svg>
                        <span className="text-[10px] font-mono font-bold text-[#FFD600] tabular-nums -mt-8 mb-3">
                          {legalBallsInCurrentOver}/6
                        </span>
                      </div>
                    </div>

                    {noOpenPrediction ? (
                      <div className="rounded-xl bg-white/15 border border-white/25 p-5 text-center space-y-1">
                        <Clock className="w-6 h-6 text-[#FFD600] mx-auto" aria-hidden="true" />
                        <p className="font-display font-bold text-lg">Next prediction coming soon</p>
                        <p className="text-xs text-blue-100">
                          All overs in this innings have started. The next window opens automatically next innings.
                        </p>
                      </div>
                    ) : !user ? (
                      <div className="rounded-xl bg-white/15 border border-white/25 p-5 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="font-display font-bold text-lg">Sign in to lock your Over {targetOver} pick</p>
                          <p className="text-xs text-blue-100">
                            Earn +10 points for the exact bucket or +3 for an adjacent bucket.
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <Link
                            to="/login"
                            className="min-h-[44px] inline-flex items-center px-5 py-2 rounded-full border border-white/75 text-white font-semibold text-xs hover:bg-white/15 transition"
                          >
                            Login
                          </Link>
                          <Link
                            to="/signup"
                            className="min-h-[44px] inline-flex items-center px-5 py-2 rounded-full bg-[#FFD600] text-[#111D48] font-bold text-xs hover:bg-amber-300 transition"
                          >
                            Sign Up Free
                          </Link>
                        </div>
                      </div>
                    ) : existingForOpenOver ? (
                      <div className="rounded-2xl bg-white/15 border-2 border-[#FFD600] p-5 flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          <span className="w-12 h-12 rounded-xl bg-[#FFD600] text-[#111D48] flex items-center justify-center shrink-0">
                            <Lock className="w-6 h-6" aria-hidden="true" />
                          </span>
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FFD600]">
                              Your pick is locked
                            </p>
                            <p className="font-display font-extrabold text-2xl text-white">
                              {existingForOpenOver.bucket} Runs · Over {targetOver}
                            </p>
                            <p className="text-xs text-blue-100">
                              Waiting for Over {targetOver} to finish for automatic settlement.
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#111D48]/60 border border-white/25 text-xs font-semibold">
                          <CheckCircle2 className="w-4 h-4 text-[#00BFA6]" aria-hidden="true" />
                          Saved on server
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {BUCKET_OPTIONS.map((opt) => {
                            const selected = selectedBucket === opt.value;
                            const OptionIcon = opt.icon;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                aria-pressed={selected}
                                disabled={submitting}
                                onClick={() => setSelectedBucket(opt.value)}
                                className={`min-h-[44px] text-left rounded-2xl p-4 transition border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD600] ${
                                  selected
                                    ? 'bg-[#FFD600] text-[#111D48] border-white shadow-[0_0_20px_rgba(255,214,0,0.45)] scale-[1.01] motion-reduce:transform-none'
                                    : 'bg-white/95 text-[#111D48] border-transparent hover:border-[#FFD600]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#111D48]/10 text-[10px] font-bold uppercase tracking-wider">
                                    <OptionIcon className="w-3 h-3" aria-hidden="true" />
                                    {opt.badge}
                                  </span>
                                  {selected ? (
                                    <CheckCircle2 className="w-5 h-5 text-[#111D48]" aria-hidden="true" />
                                  ) : null}
                                </div>
                                <div className="mt-2 flex items-baseline gap-1.5">
                                  <span className="font-display font-extrabold text-3xl tabular-nums">
                                    {opt.title}
                                  </span>
                                  <span className="text-sm font-bold">{opt.unit}</span>
                                </div>
                                <p className="text-xs text-[#334155] mt-0.5">{opt.subtitle}</p>
                                <p className="text-[11px] font-bold text-[#0047D9] mt-2">
                                  +10 exact · +3 adjacent
                                </p>
                              </button>
                            );
                          })}
                        </div>

                        {submitFeedback ? (
                          <p
                            role="alert"
                            className={`rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center gap-2 ${
                              submitFeedback.type === 'success'
                                ? 'bg-emerald-500/25 border border-emerald-300 text-white'
                                : 'bg-red-500/25 border border-red-300 text-white'
                            }`}
                          >
                            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                            {submitFeedback.text}
                          </p>
                        ) : null}

                        {/* Desktop full-width Lock my pick button */}
                        <button
                          type="button"
                          disabled={!selectedBucket || submitting}
                          onClick={handleConfirmPick}
                          style={{ background: 'linear-gradient(135deg, #FFD600, #FF9800)' }}
                          className="hidden md:block w-full min-h-[48px] py-3 rounded-full text-[#111D48] font-display font-bold text-base shadow-lg hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        >
                          {submitting
                            ? 'Locking Pick…'
                            : selectedBucket
                            ? `Lock my pick (${selectedBucket} Runs · Over ${targetOver})`
                            : 'Select a Runs Bucket Above'}
                        </button>
                      </div>
                    )}
                  </div>
                </section>

                {/* 4. MY PREDICTIONS COMPACT TIMELINE */}
                <section
                  aria-label="My prediction history"
                  className="rounded-[16px] bg-white border border-[#DCE4F2] shadow-surface overflow-hidden"
                >
                  <div className="px-4 py-3 bg-[#111D48] text-white flex items-center justify-between gap-2">
                    <h2 className="font-display font-bold text-base flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#FFD600]" aria-hidden="true" />
                      My Predictions
                    </h2>
                    {user ? <span className="text-xs text-slate-200">{user.name}</span> : null}
                  </div>

                  {!user ? (
                    <div className="p-6 text-center text-xs text-[#334155]">
                      <Link to="/login" className="text-[#007BFF] font-bold hover:underline">
                        Log in
                      </Link>{' '}
                      to view your prediction history, points, and rank.
                    </div>
                  ) : myPredictions.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#334155]">
                      No predictions submitted yet. Pick a runs bucket above before the next over begins!
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#DCE4F2] max-h-80 overflow-y-auto">
                      {myPredictions.slice(0, 15).map((p) => {
                        const isScored = p.status === 'scored';
                        const isVoid = p.status === 'void';
                        const isCorrect = isScored && p.pointsAwarded > 0;
                        return (
                          <li key={p.id || `${p.cycleNumber}-${p.innings}-${p.over}`} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="px-2 py-0.5 rounded bg-[#F1F5FF] border border-[#DCE4F2] font-mono text-[11px] font-bold text-[#111D48] shrink-0">
                                Inn {p.innings} · Ov {p.over}
                              </span>
                              <div className="min-w-0">
                                <p className="font-semibold text-[#111D48] truncate">
                                  Picked <strong>{p.bucket}</strong> runs
                                </p>
                                {isScored && p.actualRuns !== null && p.actualRuns !== undefined ? (
                                  <p className="text-[11px] text-[#334155]">
                                    Actual: {p.actualRuns} runs ({p.actualBucket})
                                  </p>
                                ) : isVoid ? (
                                  <p className="text-[11px] text-[#334155]">Innings ended early · Voided</p>
                                ) : (
                                  <p className="text-[11px] text-[#007BFF] font-medium">Awaiting over completion…</p>
                                )}
                              </div>
                            </div>

                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                                isScored
                                  ? isCorrect
                                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                                    : 'bg-red-50 border border-red-200 text-[#EF233C]'
                                  : isVoid
                                  ? 'bg-slate-100 border border-slate-200 text-slate-600'
                                  : 'bg-amber-50 border border-amber-200 text-amber-800'
                              }`}
                            >
                              {isScored ? (
                                isCorrect ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    Correct +{p.pointsAwarded}
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                    Wrong (0)
                                  </>
                                )
                              ) : isVoid ? (
                                'Void'
                              ) : (
                                <>
                                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                  Pending
                                </>
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </div>

              {/* Right 5 cols: Leaderboard Preview (Top 5) */}
              <div className="lg:col-span-5 space-y-3 min-w-0">
                <LeaderboardPanel entries={leaderboard} maxEntries={5} title="Top Predictors" />
                <div className="flex justify-end">
                  <Link
                    to="/matches/demo?tab=leaderboard"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#007BFF] hover:underline"
                  >
                    <Medal className="w-4 h-4 text-[#FF9800]" aria-hidden="true" />
                    View Full Leaderboard
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Mobile Fixed Bottom "Lock my pick" CTA above MobileBottomNav */}
            {user && !noOpenPrediction && !existingForOpenOver ? (
              <div className="md:hidden fixed bottom-16 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#DCE4F2] px-3 py-2.5 shadow-lg">
                <button
                  type="button"
                  disabled={!selectedBucket || submitting}
                  onClick={handleConfirmPick}
                  style={{ background: 'linear-gradient(135deg, #FFD600, #FF9800)' }}
                  className="w-full min-h-[44px] py-2.5 rounded-full text-[#111D48] font-display font-bold text-base shadow-md hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed transition"
                >
                  {submitting
                    ? 'Locking Pick…'
                    : selectedBucket
                    ? `Lock my pick (${selectedBucket} Runs)`
                    : 'Select a Runs Bucket Above'}
                </button>
              </div>
            ) : null}
          </>
        )}
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
