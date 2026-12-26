import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  LayoutGrid,
  ListChecks,
  Medal,
  MessageSquare,
  Radio,
  RefreshCw,
  Sparkles,
  Trophy,
  WifiOff
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { cacheOfflineSnapshot, readOfflineSnapshot } from '../utils/format.js';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { ScoreHeader } from '../components/ScoreHeader.jsx';
import { CurrentPlayStrip } from '../components/CurrentPlayStrip.jsx';
import { MediaImage, PlayerPortrait } from '../components/CricketAssets.jsx';
import { BallFeed } from '../components/BallFeed.jsx';
import { ScorecardPanel } from '../components/ScorecardPanel.jsx';
import { OverRunChart } from '../components/OverRunChart.jsx';
import { PredictionPanel } from '../components/PredictionPanel.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { FanChatPanel } from '../components/FanChatPanel.jsx';
import { AskAIPanel } from '../components/AskAIPanel.jsx';
import { AdminControls } from '../components/AdminControls.jsx';

const TABS = [
  { id: 'overview', label: 'Live', icon: LayoutGrid },
  { id: 'scorecard', label: 'Scorecard', icon: ListChecks },
  { id: 'commentary', label: 'Commentary', icon: Radio },
  { id: 'predictions', label: 'Predictions', icon: Trophy },
  { id: 'chat', label: 'Fan Chat', icon: MessageSquare },
  { id: 'ai', label: 'AI Insights', icon: Sparkles },
  { id: 'leaderboard', label: 'Leaderboard', icon: Medal }
];

function formatOversCount(legalBalls = 0) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function applyBallToInningsData(inningsData, activeInnings, sc, incoming, applyStats) {
  if (!Array.isArray(inningsData) || !sc || !activeInnings) return inningsData;
  let found = false;
  const next = inningsData.map((inn) => {
    if (inn.innings !== activeInnings) return inn;
    found = true;

    let batters = Array.isArray(inn.batters) ? inn.batters.map((b) => ({ ...b })) : [];
    let bowlers = Array.isArray(inn.bowlers) ? bowlersCopy(inn.bowlers) : [];

    if (applyStats && incoming) {
      const extrasType = incoming.extras?.type || incoming.extrasType || 'none';
      const runsOffBat = incoming.runsOffBat ?? incoming.batterRuns ?? 0;
      const totalRuns = incoming.totalRuns ?? 0;
      const isLegal = incoming.isLegal !== false;
      const isWicket = Boolean(incoming.isWicket);
      const wicketType = incoming.wicketType || incoming.dismissalType || 'bowled';
      const batterName = incoming.batter;
      const bowlerName = incoming.bowler;

      if (batterName) {
        let b = batters.find((x) => x.name === batterName);
        if (!b) {
          b = {
            name: batterName,
            team: inn.battingTeam || '',
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            strikeRate: 0,
            isOut: false,
            dismissal: 'not out'
          };
          batters.push(b);
        }
        if (extrasType !== 'wide') {
          b.balls = (b.balls || 0) + 1;
          b.runs = (b.runs || 0) + runsOffBat;
          if (runsOffBat === 4) b.fours = (b.fours || 0) + 1;
          if (runsOffBat === 6) b.sixes = (b.sixes || 0) + 1;
          b.strikeRate = b.balls > 0 ? Number(((b.runs * 100) / b.balls).toFixed(2)) : 0;
        }
        if (isWicket) {
          b.isOut = true;
          b.dismissal = wicketType === 'runOut' ? 'run out' : `${wicketType} b ${bowlerName}`;
        }
      }

      if (bowlerName) {
        let bw = bowlers.find((x) => x.name === bowlerName);
        if (!bw) {
          bw = {
            name: bowlerName,
            team: inn.bowlingTeam || '',
            overs: '0.0',
            legalBalls: 0,
            maidens: 0,
            runsConceded: 0,
            wickets: 0,
            wides: 0,
            noBalls: 0,
            economy: 0
          };
          bowlers.push(bw);
        }
        if (extrasType !== 'bye' && extrasType !== 'legBye') {
          bw.runsConceded = (bw.runsConceded || 0) + totalRuns;
        }
        if (extrasType === 'wide') bw.wides = (bw.wides || 0) + 1;
        if (extrasType === 'noBall') bw.noBalls = (bw.noBalls || 0) + 1;
        if (isLegal) {
          bw.legalBalls = (bw.legalBalls || 0) + 1;
        }
        bw.overs = formatOversCount(bw.legalBalls || 0);
        bw.economy =
          bw.legalBalls > 0 ? Number(((bw.runsConceded * 6) / bw.legalBalls).toFixed(2)) : 0;
        if (isWicket && wicketType !== 'runOut') {
          bw.wickets = (bw.wickets || 0) + 1;
        }
      }
    }

    // Ensure new striker/nonStriker/bowler exist in arrays right after rotation or wicket
    for (const name of [sc.striker, sc.nonStriker].filter(Boolean)) {
      if (!batters.some((x) => x.name === name)) {
        batters.push({
          name,
          team: inn.battingTeam || '',
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          strikeRate: 0,
          isOut: false,
          dismissal: 'not out'
        });
      }
    }
    if (sc.currentBowler && !bowlers.some((x) => x.name === sc.currentBowler)) {
      bowlers.push({
        name: sc.currentBowler,
        team: inn.bowlingTeam || '',
        overs: '0.0',
        legalBalls: 0,
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
        economy: 0
      });
    }

    return {
      ...inn,
      runs: sc.runs ?? inn.runs,
      wickets: sc.wickets ?? inn.wickets,
      legalBalls: sc.legalBalls ?? inn.legalBalls,
      overs: sc.overs ?? inn.overs,
      runRate: sc.runRate ?? inn.runRate,
      extras: sc.extras ?? inn.extras,
      striker: sc.striker ?? inn.striker,
      nonStriker: sc.nonStriker ?? inn.nonStriker,
      currentBowler: sc.currentBowler ?? inn.currentBowler,
      batters,
      bowlers
    };
  });
  return found ? next : inningsData;
}

function bowlersCopy(list) {
  return list.map((bw) => ({ ...bw }));
}

export function MatchCentre() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const matchId = id || 'demo';
  const { user } = useAuth();
  const { notify } = useToast();

  const tabFromUrl = searchParams.get('tab');
  const normalizedTab = tabFromUrl === 'live' ? 'overview' : tabFromUrl;
  const initialTab = TABS.some((t) => t.id === normalizedTab) ? normalizedTab : 'overview';

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [allOlderLoaded, setAllOlderLoaded] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [myPredictions, setMyPredictions] = useState([]);
  const [lastSeq, setLastSeq] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [usingOfflineCache, setUsingOfflineCache] = useState(false);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const tabRefs = useRef({});

  useEffect(() => {
    const el = tabRefs.current[activeTab];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }
  }, [activeTab]);

  // Sync tab with URL query param when navigating via navbar/footer/bottom nav
  useEffect(() => {
    const nextTab = tabFromUrl === 'live' ? 'overview' : tabFromUrl;
    if (nextTab && TABS.some((t) => t.id === nextTab) && nextTab !== activeTab) {
      setActiveTab(nextTab);
    }
  }, [tabFromUrl]);

  const selectTab = (tabId) => {
    setActiveTab(tabId);
    const next = new URLSearchParams(searchParams);
    if (tabId === 'overview') next.delete('tab');
    else next.set('tab', tabId);
    setSearchParams(next, { replace: true });
  };

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUsingOfflineCache(false);
    setAllOlderLoaded(false);
    try {
      const [matchRes, lbRes, chatRes] = await Promise.all([
        api.getMatch(matchId),
        api.getLeaderboard(matchId),
        api.getChat(matchId, 60)
      ]);

      const m = matchRes.match;
      setMatch(m);
      let initialBalls = [...(m.recentBalls || [])].sort((a, b) => b.seq - a.seq);
      if ((m.lastSeq || 0) > initialBalls.length) {
        try {
          const since = Math.max(0, (m.lastSeq || 0) - 260);
          const ballsRes = await api.getBalls(matchId, since);
          if (Array.isArray(ballsRes?.balls) && ballsRes.balls.length > 0) {
            initialBalls = [...ballsRes.balls].sort((a, b) => b.seq - a.seq);
          }
        } catch {
          // keep m.recentBalls fallback
        }
      }
      setBalls(initialBalls);
      setLastSeq(m.lastSeq || initialBalls[0]?.seq || 0);
      setLeaderboard(lbRes.leaderboard || []);
      setChatMessages(chatRes.messages || []);
      cacheOfflineSnapshot(matchId, m);
    } catch (err) {
      const cached = readOfflineSnapshot(matchId);
      if (cached) {
        setMatch(cached);
        setBalls([...(cached.recentBalls || [])].sort((a, b) => b.seq - a.seq));
        setLastSeq(cached.lastSeq || 0);
        setUsingOfflineCache(true);
      } else {
        setError(err.message || 'Failed to load match data.');
      }
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    if (!user) {
      setMyPredictions([]);
      return;
    }
    api
      .getMyPredictions(matchId)
      .then((res) => setMyPredictions(res.predictions || []))
      .catch(() => {});
  }, [matchId, user]);

  const handleLoadOlder = async () => {
    if (loadingOlder || balls.length === 0) return;
    setLoadingOlder(true);
    try {
      const oldestSeq = balls[balls.length - 1]?.seq || 0;
      const since = Math.max(0, oldestSeq - 60);
      const res = await api.getBalls(matchId, since);
      const fetched = Array.isArray(res?.balls) ? res.balls : [];
      const olderOnly = fetched.filter((b) => b.seq < oldestSeq);
      if (olderOnly.length === 0) {
        setAllOlderLoaded(true);
      } else {
        setBalls((prev) => {
          const seen = new Set(prev.map((x) => x.seq));
          const merged = [...prev, ...olderOnly.filter((b) => !seen.has(b.seq))];
          return merged.sort((a, b) => b.seq - a.seq).slice(0, 180);
        });
        if (since === 0) setAllOlderLoaded(true);
      }
    } catch {
      notify('Unable to load older commentary right now.', 'error');
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleToggleNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      notify('Browser notifications are not supported on this device.', 'warning');
      return;
    }
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      notify('Wicket alerts disabled.', 'info');
      return;
    }
    const permission = await Notification.requestPermission();
    const granted = permission === 'granted';
    setNotificationsEnabled(granted);
    notify(
      granted ? 'Wicket alerts enabled!' : 'Notification permission was denied.',
      granted ? 'success' : 'warning'
    );
  };

  const handleBall = useCallback(
    (msg) => {
      const incoming = msg.ball;
      if (!incoming) return;

      setLastSeq((prev) => Math.max(prev, msg.seq));
      setBalls((prev) => {
        if (prev.some((b) => b.seq === msg.seq)) return prev;
        return [incoming, ...prev].slice(0, 260);
      });

      let needsFullRefresh = false;
      setMatch((prev) => {
        if (!prev) return prev;
        const alreadyApplied = msg.seq <= (prev.lastSeq || 0);
        const nextCycle =
          msg.predictionWindow?.cycleNumber ?? incoming.cycleNumber ?? prev.cycleNumber;
        const nextInnings = msg.predictionWindow?.innings ?? incoming.innings ?? prev.innings;
        const nextScorecard = msg.scorecard || incoming.snapshot || prev.scorecard;

        if (nextCycle !== prev.cycleNumber || nextInnings !== prev.innings) {
          needsFullRefresh = true;
        }
        if (alreadyApplied && !needsFullRefresh) return prev;

        let nextInningsData;
        if (msg.activeInnings) {
          const baseList =
            nextCycle !== prev.cycleNumber
              ? []
              : Array.isArray(prev.inningsData)
              ? prev.inningsData
              : [];
          const exists = baseList.some((inn) => inn.innings === msg.activeInnings.innings);
          nextInningsData = exists
            ? baseList.map((inn) =>
                inn.innings === msg.activeInnings.innings ? msg.activeInnings : inn
              )
            : [...baseList, msg.activeInnings];
        } else {
          nextInningsData = applyBallToInningsData(
            prev.inningsData,
            incoming.innings ?? prev.innings,
            nextScorecard,
            incoming,
            !alreadyApplied && !needsFullRefresh
          );
        }

        const updated = {
          ...prev,
          lastSeq: Math.max(prev.lastSeq || 0, msg.seq),
          cycleNumber: nextCycle,
          innings: nextInnings,
          startedOver: msg.predictionWindow?.lockedUpToOver ?? prev.startedOver,
          scorecard: nextScorecard,
          inningsData: nextInningsData,
          predictionWindow: msg.predictionWindow || prev.predictionWindow,
          lastResult: incoming.matchEnded
            ? incoming.resultText || null
            : nextCycle !== prev.cycleNumber
            ? null
            : prev.lastResult
        };
        cacheOfflineSnapshot(matchId, updated);
        return updated;
      });

      if (
        !msg.replayed &&
        incoming.isWicket &&
        notificationsEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification('WICKET! — Krikbuzz Live', {
          body: `${incoming.batter} out (${incoming.wicketType || 'wicket'})! ${incoming.battingTeam} ${incoming.snapshot?.runs}/${incoming.snapshot?.wickets}`
        });
      }

      if (
        !msg.replayed &&
        (needsFullRefresh ||
          incoming.isWicket ||
          incoming.legalBallNumberInOver === 6 ||
          incoming.inningsEnded)
      ) {
        api
          .getMatch(matchId)
          .then((res) => {
            setMatch(res.match);
            cacheOfflineSnapshot(matchId, res.match);
          })
          .catch(() => {});
      }
    },
    [matchId, notificationsEnabled]
  );

  const handleCommentary = useCallback((msg) => {
    setBalls((prev) =>
      prev.map((b) =>
        b.seq === msg.seq ? { ...b, aiCommentary: msg.commentary, commentarySource: 'ai' } : b
      )
    );
  }, []);

  const handleChat = useCallback((message) => {
    if (!message) return;
    setChatMessages((prev) => {
      if (prev.some((m) => m.id === message.id)) return prev;
      return [...prev, message].slice(-120);
    });
  }, []);

  const handleLeaderboard = useCallback(
    (msg) => {
      if (Array.isArray(msg.leaderboard)) {
        setLeaderboard(msg.leaderboard);
      }
      if (user) {
        api
          .getMyPredictions(matchId)
          .then((res) => setMyPredictions(res.predictions || []))
          .catch(() => {});
      }
    },
    [matchId, user]
  );

  const handleInningsSummary = useCallback(
    (msg) => {
      if (!msg.summary) return;
      setMatch((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          inningsSummaries: [...(prev.inningsSummaries || []), msg.summary].slice(-10)
        };
      });
      notify(`Innings ${msg.innings} highlights ready!`, 'info');
    },
    [notify]
  );

  const handlePredictionEvent = useCallback(
    (msg) => {
      if (msg.type === 'prediction_result' && user) {
        api
          .getMyPredictions(matchId)
          .then((res) => setMyPredictions(res.predictions || []))
          .catch(() => {});
        const mine = (msg.results || []).find((r) => r.userId === user.id);
        if (mine) {
          if (mine.status === 'void') {
            notify(`Over ${msg.over} prediction voided (incomplete over).`, 'info');
          } else {
            notify(
              `Over ${msg.over} scored: +${mine.pointsAwarded} pts (${mine.actualRuns} runs)!`,
              mine.pointsAwarded > 0 ? 'success' : 'warning'
            );
          }
        }
      }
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
      }
    },
    [matchId, user, notify]
  );

  const { status: wsStatus, replayedCount } = useMatchSocket({
    matchId,
    initialSeq: lastSeq,
    enabled: !loading && !error,
    onBall: handleBall,
    onCommentary: handleCommentary,
    onChat: handleChat,
    onLeaderboard: handleLeaderboard,
    onInningsSummary: handleInningsSummary,
    onPredictionEvent: handlePredictionEvent
  });

  const latestSummary =
    match?.inningsSummaries?.length > 0
      ? match.inningsSummaries[match.inningsSummaries.length - 1]
      : null;

  const handlePredictionSaved = (pred) => {
    setMyPredictions((prev) => [pred, ...prev]);
    notify(`Predicted "${pred.bucket}" for Over ${pred.over}!`, 'success');
  };

  const hasOlder = !allOlderLoaded && balls.length > 0 && (balls[balls.length - 1]?.seq || 0) > 1;

  // Compute deterministic Top Scorer & Leading Wicket-Taker from stored inningsData
  const allBatters = (match?.inningsData || []).flatMap((inn) =>
    (inn.batters || []).map((b) => ({ ...b, team: inn.battingTeam, innings: inn.innings }))
  );
  const topScorer = allBatters.reduce(
    (best, b) => (!best || b.runs > best.runs ? b : best),
    null
  );
  const allBowlers = (match?.inningsData || []).flatMap((inn) =>
    (inn.bowlers || []).map((bw) => ({ ...bw, team: inn.bowlingTeam, innings: inn.innings }))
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

  const activeInn = match?.inningsData?.find((i) => i.innings === match.innings);
  const strikerStats = activeInn?.batters?.find((b) => b.name === match?.scorecard?.striker);
  const nonStrikerStats = activeInn?.batters?.find((b) => b.name === match?.scorecard?.nonStriker);
  const bowlerStats = activeInn?.bowlers?.find((bw) => bw.name === match?.scorecard?.currentBowler);
  const isNotStarted = !loading && !error && match && (match.lastSeq ?? 0) === 0 && balls.length === 0;
  const isInningsBreak = String(match?.status || '').toLowerCase() === 'innings_break';
  const isMatchFinished = String(match?.status || '').toLowerCase() === 'completed';

  return (
    <div className="min-h-screen bg-[#F1F5FF] text-[#111D48] flex flex-col overflow-x-hidden">
      <Navbar
        wsStatus={wsStatus}
        replayedCount={replayedCount}
        notificationsEnabled={notificationsEnabled}
        onToggleNotifications={handleToggleNotifications}
      />

      <main
        id="main-content"
        className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-5 py-4 sm:py-5 pb-24 md:pb-10 space-y-4"
      >
        {/* Disconnected / Reconnecting Banner */}
        {(wsStatus === 'offline' || wsStatus === 'reconnecting') && !loading && !error ? (
          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 flex items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2 font-semibold">
              <WifiOff className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span>
                {wsStatus === 'offline'
                  ? 'Connection lost. Live deliveries will replay in order once reconnected.'
                  : 'Reconnecting to live stream — missed deliveries will replay automatically.'}
              </span>
            </span>
          </div>
        ) : null}

        {usingOfflineCache ? (
          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 flex items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2.5">
              <MediaImage
                src="/images/illustrations/offline-pitch.svg"
                alt="Offline connection"
                width={120}
                height={96}
                className="w-9 h-7 rounded object-cover shrink-0"
              />
              <span className="font-semibold">
                Viewing cached offline scorecard. Live updates resume automatically when online.
              </span>
            </span>
            <button
              type="button"
              onClick={loadInitialData}
              className="min-h-[36px] px-3 py-1 rounded-full bg-amber-200 text-[#111D48] font-bold hover:bg-amber-300 shrink-0"
            >
              Retry
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading match centre">
            <div className="h-56 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none" />
            <div className="h-12 rounded-xl bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 h-96 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none" />
              <div className="lg:col-span-4 h-96 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-[16px] border border-red-200 bg-white p-10 text-center space-y-3 shadow-surface"
          >
            <MediaImage
              src="/images/illustrations/unavailable-match.svg"
              alt="Match data unavailable"
              width={120}
              height={96}
              className="w-24 h-20 mx-auto rounded-xl border border-[#DCE4F2]"
            />
            <h1 className="font-display text-lg font-bold text-[#111D48]">Unable to load match</h1>
            <p className="text-xs text-[#475569]">{error}</p>
            <button
              type="button"
              onClick={loadInitialData}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#007BFF] text-white text-xs font-bold hover:bg-blue-700 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF]"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : (
          <>
            <ScoreHeader
              match={match}
              lastSeq={lastSeq}
              wsStatus={wsStatus}
              replayedCount={replayedCount}
            />

            <CurrentPlayStrip match={match} balls={balls} />

            {/* Match State Banners: Not Started / Innings Break / Match Finished */}
            {isNotStarted ? (
              <div
                role="status"
                className="rounded-xl border border-[#DCE4F2] bg-white px-4 py-3 text-xs text-[#111D48] flex items-center justify-between gap-2 shadow-surface"
              >
                <span className="font-semibold">
                  Match has not started yet — waiting for the first simulated delivery.
                </span>
              </div>
            ) : isInningsBreak ? (
              <div
                role="status"
                className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900 flex items-center justify-between gap-2"
              >
                <span className="font-bold">
                  Innings Break — Target {match?.scorecard?.target ?? 'TBD'}. Second innings starting shortly.
                </span>
              </div>
            ) : isMatchFinished && match?.lastResult ? (
              <div
                role="status"
                className="rounded-xl border border-[#FFB800] bg-amber-50 px-4 py-3 text-xs text-[#111D48] flex flex-wrap items-center justify-between gap-2"
              >
                <span className="font-bold flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#FFB800]" aria-hidden="true" />
                  Match Finished: {match.lastResult}
                </span>
                <span className="text-[11px] font-medium text-[#475569]">
                  Next simulated cycle starting automatically
                </span>
              </div>
            ) : null}

            <AdminControls matchId={matchId} onActionDone={loadInitialData} />

            {/* Sticky Accessible Horizontal Match Navigation Tabs */}
            <div className="sticky top-[56px] sm:top-[64px] z-30 bg-[#F1F5FF]/95 backdrop-blur border-b border-[#DCE4F2] relative">
              <div
                aria-hidden="true"
                className="pointer-events-none sm:hidden absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-[#F1F5FF] to-transparent z-10"
              />
              <div className="overflow-x-auto no-scrollbar">
                <div
                  role="tablist"
                  aria-label="Match centre sections"
                  className="flex items-center gap-1 min-w-max pr-6 sm:pr-0"
                >
                  {TABS.map((t) => {
                    const Icon = t.icon;
                    const active = activeTab === t.id;
                    return (
                      <button
                        key={t.id}
                        ref={(el) => {
                          tabRefs.current[t.id] = el;
                        }}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => selectTab(t.id)}
                        className={`min-h-[44px] inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 text-xs font-display font-bold border-b-2 transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF] ${
                          active
                            ? 'border-[#007BFF] text-[#007BFF]'
                            : 'border-transparent text-[#475569] hover:text-[#111D48] hover:border-slate-300'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* TAB 1: LIVE (Desktop: 8 cols main left + 4 cols predictions/chat right) */}
            {activeTab === 'overview' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Main Content (8 cols) */}
                <div className="lg:col-span-8 space-y-5 min-w-0">
                  {latestSummary ? (
                    <section
                      aria-label="Latest innings highlights"
                      className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface overflow-hidden grid grid-cols-1 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-4 relative min-h-[120px]">
                        <MediaImage
                          src="/images/highlights/match-action.webp"
                          alt="Archival international cricket match photograph"
                          width={1200}
                          height={678}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="sm:col-span-8 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <h2 className="text-[11px] font-display font-bold uppercase tracking-wider text-[#007BFF] flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                            Latest Match Highlights — Innings {latestSummary.innings}
                          </h2>
                          <span className="text-[10px] text-[#64748B]">Innings {latestSummary.innings}</span>
                        </div>
                        <p className="text-xs font-bold text-[#111D48]">{latestSummary.headline}</p>
                        <ul className="mt-1.5 space-y-1 text-xs text-[#475569] list-disc list-inside">
                          {(latestSummary.highlights || []).map((h, idx) => (
                            <li key={idx}>{h}</li>
                          ))}
                        </ul>
                      </div>
                    </section>
                  ) : null}

                  {/* Top Performers & Pitch Visualization Strip */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    {topScorer ? (
                      <div className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-3.5 flex items-center gap-3">
                        <PlayerPortrait name={topScorer.name} team={topScorer.team} size="lg" />
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                            Top Scorer (Inn {topScorer.innings})
                          </span>
                          <p className="font-display font-bold text-sm text-[#111D48] truncate">
                            {topScorer.name}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-[#475569]">
                            <strong className="text-[#111D48]">{topScorer.runs}</strong> ({topScorer.balls}b) • {topScorer.fours}×4 {topScorer.sixes}×6
                          </p>
                        </div>
                      </div>
                    ) : null}

                    {topBowler ? (
                      <div className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-3.5 flex items-center gap-3">
                        <PlayerPortrait name={topBowler.name} team={topBowler.team} size="lg" />
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-red-700 block">
                            Leading Bowler (Inn {topBowler.innings})
                          </span>
                          <p className="font-display font-bold text-sm text-[#111D48] truncate">
                            {topBowler.name}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-[#475569]">
                            <strong className="text-[#111D48]">{topBowler.wickets}/{topBowler.runsConceded}</strong> ({topBowler.overs} ov)
                          </p>
                        </div>
                      </div>
                    ) : null}

                    <div className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-2.5 flex items-center gap-3">
                      <MediaImage
                        src="/images/illustrations/pitch-visualization.svg"
                        alt="Cricket pitch trajectory visualization"
                        width={360}
                        height={150}
                        className="w-24 h-12 rounded-lg object-cover shrink-0 border border-[#DCE4F2]"
                      />
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block">
                          Pitch &amp; Matchup
                        </span>
                        <p className="text-[11px] text-[#475569] truncate">
                          {match?.scorecard?.striker || '—'} vs {match?.scorecard?.currentBowler || '—'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <OverRunChart overs={match?.recentOvers || []} />

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#111D48] flex items-center gap-2">
                        <Radio className="w-4 h-4 text-[#EF4444]" aria-hidden="true" />
                        Live Commentary ({balls.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() => selectTab('commentary')}
                        className="text-xs font-bold text-[#007BFF] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF] rounded"
                      >
                        Full timeline →
                      </button>
                    </div>
                    <BallFeed
                      balls={balls.slice(0, 18)}
                      overSummaries={match?.recentOvers || []}
                      hasOlder={hasOlder}
                      loadingOlder={loadingOlder}
                      onLoadOlder={handleLoadOlder}
                    />
                  </div>
                </div>

                {/* Sidebar (4 cols): Predictions & Fan Chat + Leaderboard & Ask AI */}
                <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-[120px] min-w-0">
                  <PredictionPanel
                    matchId={matchId}
                    match={match}
                    myPredictions={myPredictions}
                    onPredictionSaved={handlePredictionSaved}
                  />
                  <FanChatPanel matchId={matchId} messages={chatMessages} />
                  <LeaderboardPanel entries={leaderboard} maxEntries={5} />
                  <AskAIPanel matchId={matchId} />
                </aside>
              </div>
            ) : null}

            {/* TAB 2: COMMENTARY */}
            {activeTab === 'commentary' ? (
              <div className="max-w-4xl space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-[#111D48]">
                    Ball-by-Ball Commentary
                  </h2>
                  <span className="text-xs font-mono text-[#64748B]">
                    {balls.length} deliveries loaded
                  </span>
                </div>
                <BallFeed
                  balls={balls}
                  overSummaries={match?.recentOvers || []}
                  hasOlder={hasOlder}
                  loadingOlder={loadingOlder}
                  onLoadOlder={handleLoadOlder}
                />
              </div>
            ) : null}

            {/* TAB 3: SCORECARD */}
            {activeTab === 'scorecard' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-8 min-w-0 overflow-x-auto">
                  <ScorecardPanel match={match} />
                </div>
                <div className="lg:col-span-4 space-y-5 min-w-0">
                  <OverRunChart overs={match?.recentOvers || []} />
                </div>
              </div>
            ) : null}

            {/* TAB 4: PREDICTIONS */}
            {activeTab === 'predictions' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-5 min-w-0">
                  <PredictionPanel
                    matchId={matchId}
                    match={match}
                    myPredictions={myPredictions}
                    onPredictionSaved={handlePredictionSaved}
                  />
                </div>
                <div className="lg:col-span-7 min-w-0 space-y-5">
                  <LeaderboardPanel entries={leaderboard} maxEntries={15} title="Championship Leaderboard" />
                  <div className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-4 flex items-center gap-3 text-xs text-[#475569]">
                    <BarChart3 className="w-5 h-5 text-[#FFB800] shrink-0" aria-hidden="true" />
                    <span>
                      Scoring is idempotent and settled automatically at the end of every completed over:
                      <strong className="text-emerald-700"> +10 exact</strong>,{' '}
                      <strong className="text-[#007BFF]">+3 adjacent</strong>, 0 otherwise. Incomplete overs are voided.
                    </span>
                  </div>
                </div>
              </div>
            ) : null}

            {/* TAB 4B: LEADERBOARD */}
            {activeTab === 'leaderboard' ? (
              <div className="max-w-4xl">
                <LeaderboardPanel
                  entries={leaderboard}
                  maxEntries={20}
                  title="Championship Leaderboard"
                  showPodium
                />
              </div>
            ) : null}

            {/* TAB 5: FAN CHAT */}
            {activeTab === 'chat' ? (
              <div className="max-w-3xl">
                <FanChatPanel matchId={matchId} messages={chatMessages} />
              </div>
            ) : null}

            {/* TAB 6: AI INSIGHTS */}
            {activeTab === 'ai' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7 min-w-0">
                  <AskAIPanel matchId={matchId} />
                </div>
                <div className="lg:col-span-5 space-y-4 min-w-0">
                  {(match?.inningsSummaries || []).length > 0 ? (
                    <section className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-4 space-y-3">
                      <h2 className="font-display text-sm font-bold text-[#111D48] flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-[#7B16C9]" aria-hidden="true" />
                        AI Innings Summaries
                      </h2>
                      {[...(match.inningsSummaries || [])].reverse().slice(0, 4).map((s, idx) => (
                        <article
                          key={`${s.cycleNumber}-${s.innings}-${idx}`}
                          className="rounded-xl border border-[#DCE4F2] bg-[#F8FAFF] p-3 text-xs space-y-1"
                        >
                          <p className="font-bold text-[#111D48]">
                            Innings {s.innings}: {s.headline}
                          </p>
                          <ul className="list-disc list-inside text-[#475569] space-y-0.5">
                            {(s.highlights || []).map((h, hIdx) => (
                              <li key={hIdx}>{h}</li>
                            ))}
                          </ul>
                        </article>
                      ))}
                    </section>
                  ) : (
                    <div className="rounded-[16px] border border-dashed border-[#DCE4F2] bg-white p-6 text-center text-xs text-[#64748B]">
                      AI innings highlights are generated automatically when each innings finishes.
                    </div>
                  )}
                </div>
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
