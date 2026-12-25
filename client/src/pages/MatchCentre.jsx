import React, { useCallback, useEffect, useState } from 'react';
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
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'commentary', label: 'Commentary', icon: Radio },
  { id: 'scorecard', label: 'Scorecard', icon: ListChecks },
  { id: 'predictions', label: 'Predictions', icon: Trophy },
  { id: 'leaderboard', label: 'Leaderboard', icon: Medal },
  { id: 'chat', label: 'Fan Chat', icon: MessageSquare },
  { id: 'ai', label: 'AI Insights', icon: Sparkles }
];

function syncInningsDataWithScorecard(inningsData, activeInnings, sc) {
  if (!Array.isArray(inningsData) || !sc || !activeInnings) return inningsData;
  let found = false;
  const next = inningsData.map((inn) => {
    if (inn.innings !== activeInnings) return inn;
    found = true;
    return {
      ...inn,
      runs: sc.runs ?? inn.runs,
      wickets: sc.wickets ?? inn.wickets,
      legalBalls: sc.legalBalls ?? inn.legalBalls,
      overs: sc.overs ?? inn.overs,
      runRate: sc.runRate ?? inn.runRate,
      extras: sc.extras ?? inn.extras,
      striker: sc.striker ?? inn.striker,
      nonStriker: sc.nonStriker ?? inn.nonStriker
    };
  });
  return found ? next : inningsData;
}

export function MatchCentre() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const matchId = id || 'demo';
  const { user } = useAuth();
  const { notify } = useToast();

  const tabFromUrl = searchParams.get('tab');
  const initialTab = TABS.some((t) => t.id === tabFromUrl) ? tabFromUrl : 'overview';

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

  // Sync tab with URL query param when navigating via navbar/footer/bottom nav
  useEffect(() => {
    if (tabFromUrl && TABS.some((t) => t.id === tabFromUrl) && tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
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
      const initialBalls = [...(m.recentBalls || [])].sort((a, b) => b.seq - a.seq);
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
        return [incoming, ...prev].slice(0, 120);
      });

      let needsFullRefresh = false;
      setMatch((prev) => {
        if (!prev) return prev;
        const nextCycle =
          msg.predictionWindow?.cycleNumber ?? incoming.cycleNumber ?? prev.cycleNumber;
        const nextInnings = msg.predictionWindow?.innings ?? incoming.innings ?? prev.innings;
        const nextScorecard = msg.scorecard || incoming.snapshot || prev.scorecard;

        if (nextCycle !== prev.cycleNumber || nextInnings !== prev.innings) {
          needsFullRefresh = true;
        }

        const updated = {
          ...prev,
          lastSeq: Math.max(prev.lastSeq || 0, msg.seq),
          cycleNumber: nextCycle,
          innings: nextInnings,
          startedOver: msg.predictionWindow?.lockedUpToOver ?? prev.startedOver,
          scorecard: nextScorecard,
          inningsData: syncInningsDataWithScorecard(
            prev.inningsData,
            incoming.innings ?? prev.innings,
            nextScorecard
          ),
          predictionWindow: msg.predictionWindow || prev.predictionWindow,
          lastResult: incoming.resultText || prev.lastResult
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

  return (
    <div className="min-h-screen bg-arena-950 text-ivory flex flex-col overflow-x-hidden">
      <Navbar
        wsStatus={wsStatus}
        replayedCount={replayedCount}
        notificationsEnabled={notificationsEnabled}
        onToggleNotifications={handleToggleNotifications}
      />

      <main
        id="main-content"
        className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-4"
      >
        {usingOfflineCache ? (
          <div
            role="status"
            className="rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-xs text-gold-300 flex items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2.5">
              <MediaImage
                src="/images/illustrations/offline-pitch.svg"
                alt="Offline connection"
                width={120}
                height={96}
                className="w-9 h-7 rounded object-cover shrink-0"
              />
              <span>
                Viewing cached offline scorecard. Live updates resume automatically when online.
              </span>
            </span>
            <button
              type="button"
              onClick={loadInitialData}
              className="px-2.5 py-1 rounded-lg bg-gold/20 text-ivory font-semibold hover:bg-gold/30 shrink-0"
            >
              Retry
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading match centre">
            <div className="h-56 rounded-2xl bg-arena-850 border border-arena-700 animate-pulse" />
            <div className="h-12 rounded-xl bg-arena-850 border border-arena-700 animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 h-96 rounded-2xl bg-arena-850 border border-arena-700 animate-pulse" />
              <div className="lg:col-span-4 h-96 rounded-2xl bg-arena-850 border border-arena-700 animate-pulse" />
            </div>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-2xl border border-wicket/40 bg-arena-850 p-10 text-center space-y-3"
          >
            <MediaImage
              src="/images/illustrations/unavailable-match.svg"
              alt="Match data unavailable"
              width={120}
              height={96}
              className="w-24 h-20 mx-auto rounded-xl border border-arena-700"
            />
            <h1 className="font-display text-lg font-bold text-ivory">Unable to load match</h1>
            <p className="text-xs text-slate-400">{error}</p>
            <button
              type="button"
              onClick={loadInitialData}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand text-arena-950 text-xs font-bold hover:bg-brand-400"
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

            <AdminControls matchId={matchId} onActionDone={loadInitialData} />

            {/* Accessible Horizontal Match Navigation Tabs */}
            <div className="border-b border-arena-700/80 overflow-x-auto no-scrollbar">
              <div
                role="tablist"
                aria-label="Match centre sections"
                className="flex items-center gap-1 min-w-max"
              >
                {TABS.map((t) => {
                  const Icon = t.icon;
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => selectTab(t.id)}
                      className={`inline-flex items-center gap-2 px-4 py-3 text-xs font-display font-bold border-b-2 transition whitespace-nowrap ${
                        active
                          ? 'border-brand text-brand'
                          : 'border-transparent text-slate-400 hover:text-ivory hover:border-arena-600'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* TAB 1: OVERVIEW (Editorial 12-Column Layout: 8 Main + 4 Sidebar) */}
            {activeTab === 'overview' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-fade-in">
                {/* Main Content (8 cols) */}
                <div className="lg:col-span-8 space-y-5 min-w-0">
                  {latestSummary ? (
                    <section
                      aria-label="Latest innings highlights"
                      className="rounded-xl border border-boundary/35 bg-gradient-to-r from-boundary/[0.08] via-arena-850 to-arena-850 overflow-hidden grid grid-cols-1 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-4 relative min-h-[120px]">
                        <MediaImage
                          src="/images/highlights/match-action.webp"
                          alt="Archival international cricket match photograph"
                          width={1200}
                          height={678}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-transparent to-white/95 hidden sm:block" />
                      </div>
                      <div className="sm:col-span-8 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <h2 className="text-[11px] font-display font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                            Latest Match Highlights
                          </h2>
                          <span className="text-[10px] text-slate-500">Innings {latestSummary.innings}</span>
                        </div>
                        <p className="text-xs font-bold text-slate-900">{latestSummary.headline}</p>
                        <ul className="mt-1.5 space-y-1 text-xs text-slate-600 list-disc list-inside">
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
                      <div className="rounded-xl border border-slate-200 bg-white shadow-surface p-3.5 flex items-center gap-3">
                        <PlayerPortrait name={topScorer.name} team={topScorer.team} size="lg" />
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                            Top Scorer
                          </span>
                          <p className="font-display font-bold text-sm text-slate-900 truncate">
                            {topScorer.name}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-500">
                            <strong className="text-slate-900">{topScorer.runs}</strong> ({topScorer.balls}b) • {topScorer.fours}×4 {topScorer.sixes}×6
                          </p>
                        </div>
                      </div>
                    ) : null}

                    {topBowler ? (
                      <div className="rounded-xl border border-slate-200 bg-white shadow-surface p-3.5 flex items-center gap-3">
                        <PlayerPortrait name={topBowler.name} team={topBowler.team} size="lg" />
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-red-700 block">
                            Leading Bowler
                          </span>
                          <p className="font-display font-bold text-sm text-slate-900 truncate">
                            {topBowler.name}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-500">
                            <strong className="text-slate-900">{topBowler.wickets}/{topBowler.runsConceded}</strong> ({topBowler.overs} ov)
                          </p>
                        </div>
                      </div>
                    ) : null}

                    <div className="rounded-xl border border-slate-200 bg-white shadow-surface p-2.5 flex items-center gap-3">
                      <MediaImage
                        src="/images/illustrations/pitch-visualization.svg"
                        alt="Cricket pitch trajectory visualization"
                        width={360}
                        height={150}
                        className="w-24 h-12 rounded-lg object-cover shrink-0 border border-slate-200"
                      />
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block">
                          Pitch &amp; Matchup
                        </span>
                        <p className="text-[11px] text-slate-700 truncate">
                          {match?.scorecard?.striker || '—'} vs {match?.scorecard?.currentBowler || '—'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <OverRunChart overs={match?.recentOvers || []} />

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm font-bold uppercase tracking-wider text-ivory flex items-center gap-2">
                        <Radio className="w-4 h-4 text-brand" aria-hidden="true" />
                        Live Commentary ({balls.length})
                      </h2>
                      <button
                        type="button"
                        onClick={() => selectTab('commentary')}
                        className="text-xs font-semibold text-brand hover:underline"
                      >
                        Full timeline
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

                {/* Sidebar (4 cols) */}
                <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-[76px] min-w-0">
                  <PredictionPanel
                    matchId={matchId}
                    match={match}
                    myPredictions={myPredictions}
                    onPredictionSaved={handlePredictionSaved}
                  />
                  <LeaderboardPanel entries={leaderboard} maxEntries={5} />
                  <FanChatPanel matchId={matchId} messages={chatMessages} />
                  <AskAIPanel matchId={matchId} />
                </aside>
              </div>
            ) : null}

            {/* TAB 2: COMMENTARY */}
            {activeTab === 'commentary' ? (
              <div className="max-w-4xl space-y-4 animate-fade-in">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-ivory">
                    Ball-by-Ball Commentary
                  </h2>
                  <span className="text-xs font-mono text-slate-400">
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
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-fade-in">
                <div className="lg:col-span-8 min-w-0">
                  <ScorecardPanel match={match} />
                </div>
                <div className="lg:col-span-4 space-y-5 min-w-0">
                  <OverRunChart overs={match?.recentOvers || []} />
                </div>
              </div>
            ) : null}

            {/* TAB 4: PREDICTIONS */}
            {activeTab === 'predictions' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-fade-in">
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
                  <div className="rounded-xl border border-arena-700 bg-arena-850 p-4 flex items-center gap-3 text-xs text-slate-300">
                    <BarChart3 className="w-5 h-5 text-gold shrink-0" aria-hidden="true" />
                    <span>
                      Scoring is idempotent and settled automatically at the end of every completed over:
                      <strong className="text-brand-400"> +10 exact</strong>,{' '}
                      <strong className="text-boundary-300">+3 adjacent</strong>, 0 otherwise. Incomplete overs are voided.
                    </span>
                  </div>
                </div>
              </div>
            ) : null}

            {/* TAB 4B: LEADERBOARD */}
            {activeTab === 'leaderboard' ? (
              <div className="max-w-4xl animate-fade-in">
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
              <div className="max-w-3xl animate-fade-in">
                <FanChatPanel matchId={matchId} messages={chatMessages} />
              </div>
            ) : null}

            {/* TAB 6: AI INSIGHTS */}
            {activeTab === 'ai' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-fade-in">
                <div className="lg:col-span-7 min-w-0">
                  <AskAIPanel matchId={matchId} />
                </div>
                <div className="lg:col-span-5 space-y-4 min-w-0">
                  {(match?.inningsSummaries || []).length > 0 ? (
                    <section className="rounded-xl border border-arena-700 bg-arena-850 p-4 space-y-3">
                      <h2 className="font-display text-sm font-bold text-ivory flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-boundary-300" aria-hidden="true" />
                        AI Innings Summaries
                      </h2>
                      {[...(match.inningsSummaries || [])].reverse().slice(0, 4).map((s, idx) => (
                        <article
                          key={`${s.cycleNumber}-${s.innings}-${idx}`}
                          className="rounded-lg border border-arena-700 bg-arena-900/60 p-3 text-xs space-y-1"
                        >
                          <p className="font-bold text-ivory">
                            Innings {s.innings}: {s.headline}
                          </p>
                          <ul className="list-disc list-inside text-slate-300 space-y-0.5">
                            {(s.highlights || []).map((h, hIdx) => (
                              <li key={hIdx}>{h}</li>
                            ))}
                          </ul>
                        </article>
                      ))}
                    </section>
                  ) : (
                    <div className="rounded-xl border border-dashed border-arena-700 bg-arena-900/50 p-6 text-center text-xs text-slate-400">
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
