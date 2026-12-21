import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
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
import { ScoreHeader } from '../components/ScoreHeader.jsx';
import { BallFeed } from '../components/BallFeed.jsx';
import { ScorecardPanel } from '../components/ScorecardPanel.jsx';
import { OverRunChart } from '../components/OverRunChart.jsx';
import { PredictionPanel } from '../components/PredictionPanel.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { FanChatPanel } from '../components/FanChatPanel.jsx';
import { AskAIPanel } from '../components/AskAIPanel.jsx';
import { AdminControls } from '../components/AdminControls.jsx';

const MAIN_TABS = [
  { id: 'commentary', label: 'Commentary', icon: Radio },
  { id: 'scorecard', label: 'Scorecard', icon: ListChecks },
  { id: 'overs', label: 'Overs & Highlights', icon: BarChart3 }
];

const SIDEBAR_TABS = [
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'predict', label: 'Predict', icon: Trophy },
  { id: 'ranks', label: 'Ranks', icon: Medal },
  { id: 'ask', label: 'Ask AI', icon: Sparkles }
];

const MOBILE_TABS = [
  { id: 'live', label: 'Live' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'overs', label: 'Overs' },
  { id: 'predict', label: 'Predict' },
  { id: 'chat', label: 'Chat' },
  { id: 'ranks', label: 'Ranks' },
  { id: 'ask', label: 'AI' }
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
  const matchId = id || 'demo';
  const { user } = useAuth();
  const { notify } = useToast();

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [myPredictions, setMyPredictions] = useState([]);
  const [lastSeq, setLastSeq] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [usingOfflineCache, setUsingOfflineCache] = useState(false);

  const [mainTab, setMainTab] = useState('commentary');
  const [sidebarTab, setSidebarTab] = useState('chat');
  const [mobileTab, setMobileTab] = useState('live');
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUsingOfflineCache(false);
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
        return [incoming, ...prev].slice(0, 60);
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

  const predictionWindow = match?.predictionWindow;
  const hasOpenPrediction =
    predictionWindow && predictionWindow.openOver <= (predictionWindow.oversPerInnings || 20);
  const alreadyPredictedOpen =
    hasOpenPrediction &&
    myPredictions.some(
      (p) =>
        p.cycleNumber === predictionWindow.cycleNumber &&
        p.innings === predictionWindow.innings &&
        p.over === predictionWindow.openOver
    );

  const handlePredictionSaved = (pred) => {
    setMyPredictions((prev) => [pred, ...prev]);
    notify(`Predicted "${pred.bucket}" for over ${pred.over}!`, 'success');
  };

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col overflow-x-hidden">
      <Navbar
        wsStatus={wsStatus}
        replayedCount={replayedCount}
        notificationsEnabled={notificationsEnabled}
        onToggleNotifications={handleToggleNotifications}
      />

      <main
        id="main-content"
        className="flex-1 max-w-[1280px] w-full mx-auto px-3 sm:px-5 py-4 space-y-4"
      >
        {usingOfflineCache ? (
          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex items-center justify-between gap-2"
          >
            <span className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
              Viewing cached offline scorecard. Live updates resume automatically when online.
            </span>
            <button
              type="button"
              onClick={loadInitialData}
              className="px-2.5 py-1 rounded-lg bg-amber-200/70 text-amber-950 font-semibold hover:bg-amber-200 shrink-0"
            >
              Retry
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading match centre">
            <div className="h-44 rounded-xl bg-white border border-slate-200 shadow-card animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-8 h-96 rounded-xl bg-white border border-slate-200 shadow-card animate-pulse" />
              <div className="lg:col-span-4 h-96 rounded-xl bg-white border border-slate-200 shadow-card animate-pulse" />
            </div>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-white shadow-card p-8 text-center"
          >
            <AlertCircle className="w-8 h-8 text-wicket-500 mx-auto mb-2" aria-hidden="true" />
            <h1 className="text-base font-bold text-slate-900">Unable to load match</h1>
            <p className="text-xs text-slate-600 mt-1">{error}</p>
            <button
              type="button"
              onClick={loadInitialData}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-500 text-white text-xs font-bold hover:bg-brand-600 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : (
          <>
            <ScoreHeader match={match} lastSeq={lastSeq} />
            <AdminControls matchId={matchId} onActionDone={loadInitialData} />

            {/* Mobile & tablet accessible tab switcher (< lg) */}
            <div
              role="tablist"
              aria-label="Match centre sections"
              className="flex items-center gap-1 overflow-x-auto pb-1 lg:hidden"
            >
              {MOBILE_TABS.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  type="button"
                  aria-selected={mobileTab === t.id}
                  onClick={() => setMobileTab(t.id)}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold shrink-0 border transition ${
                    mobileTab === t.id
                      ? 'bg-brand-500 text-white border-brand-600 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* DESKTOP Classic 2-Column Broadcast Layout (lg+) */}
            <div className="hidden lg:grid lg:grid-cols-12 gap-4 items-start">
              {/* LEFT MAIN STAGE (8 cols): Commentary | Scorecard | Overs & Highlights */}
              <div className="lg:col-span-8 min-w-0">
                <div className="rounded-xl border border-slate-200 bg-white shadow-card overflow-hidden">
                  <div
                    role="tablist"
                    aria-label="Main match views"
                    className="flex items-center gap-1 px-4 border-b border-slate-200 bg-slate-50/70"
                  >
                    {MAIN_TABS.map((tab) => {
                      const Icon = tab.icon;
                      const active = mainTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          role="tab"
                          type="button"
                          aria-selected={active}
                          onClick={() => setMainTab(tab.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-3 text-xs font-bold border-b-2 transition -mb-px ${
                            active
                              ? 'border-brand-500 text-brand-700 bg-white'
                              : 'border-transparent text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                          {tab.label}
                          {tab.id === 'commentary' ? (
                            <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-slate-100 text-[10px] font-mono text-slate-600">
                              {balls.length}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>

                  <div className="p-4 space-y-4">
                    {mainTab === 'commentary' ? (
                      <>
                        {latestSummary ? (
                          <section
                            aria-label="Latest innings highlights"
                            className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5"
                          >
                            <h2 className="text-[11px] font-bold uppercase tracking-wider text-brand-700 flex items-center gap-1.5 mb-1">
                              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                              Latest Match Highlights
                            </h2>
                            <p className="text-xs font-bold text-slate-900">
                              {latestSummary.headline}
                            </p>
                            <ul className="mt-1.5 space-y-0.5 text-xs text-slate-700 list-disc list-inside">
                              {(latestSummary.highlights || []).map((h, idx) => (
                                <li key={idx}>{h}</li>
                              ))}
                            </ul>
                          </section>
                        ) : null}

                        <BallFeed balls={balls} loading={false} />
                      </>
                    ) : null}

                    {mainTab === 'scorecard' ? <ScorecardPanel match={match} /> : null}

                    {mainTab === 'overs' ? (
                      <div className="space-y-4">
                        <OverRunChart overs={match?.recentOvers || []} />
                        {(match?.inningsSummaries || []).length > 0 ? (
                          <section className="space-y-3">
                            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-brand-500" aria-hidden="true" />
                              AI Innings Summaries
                            </h2>
                            {[...(match.inningsSummaries || [])].reverse().map((s, idx) => (
                              <article
                                key={`${s.cycleNumber}-${s.innings}-${idx}`}
                                className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4"
                              >
                                <p className="text-xs font-bold text-slate-900">
                                  Cycle #{s.cycleNumber} • Innings {s.innings}: {s.headline}
                                </p>
                                <ul className="mt-1.5 space-y-0.5 text-xs text-slate-700 list-disc list-inside">
                                  {(s.highlights || []).map((h, hIdx) => (
                                    <li key={hIdx}>{h}</li>
                                  ))}
                                </ul>
                              </article>
                            ))}
                          </section>
                        ) : (
                          <p className="text-xs text-slate-500 text-center py-6 border border-dashed border-slate-200 rounded-xl">
                            AI innings highlights appear automatically when an innings completes.
                          </p>
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* RIGHT STICKY SIDEBAR (4 cols): Segmented Card for Chat | Predict | Ranks | Ask AI */}
              <aside className="lg:col-span-4 lg:sticky lg:top-[68px] min-w-0">
                <div className="rounded-xl border border-slate-200 bg-white shadow-card overflow-hidden">
                  <div
                    role="tablist"
                    aria-label="Interactive match tools"
                    className="grid grid-cols-4 border-b border-slate-200 bg-slate-50 p-1 gap-1"
                  >
                    {SIDEBAR_TABS.map((tab) => {
                      const Icon = tab.icon;
                      const active = sidebarTab === tab.id;
                      const showDot = tab.id === 'predict' && hasOpenPrediction && !alreadyPredictedOpen;
                      return (
                        <button
                          key={tab.id}
                          role="tab"
                          type="button"
                          aria-selected={active}
                          onClick={() => setSidebarTab(tab.id)}
                          className={`relative inline-flex flex-col sm:flex-row items-center justify-center gap-1 py-2 px-1.5 rounded-lg text-[11px] font-bold transition ${
                            active
                              ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{tab.label}</span>
                          {showDot ? (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0"
                              aria-hidden="true"
                              title="Prediction open"
                            />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    {sidebarTab === 'chat' ? (
                      <FanChatPanel matchId={matchId} messages={chatMessages} bare />
                    ) : null}
                    {sidebarTab === 'predict' ? (
                      <PredictionPanel
                        matchId={matchId}
                        match={match}
                        myPredictions={myPredictions}
                        onPredictionSaved={handlePredictionSaved}
                        bare
                      />
                    ) : null}
                    {sidebarTab === 'ranks' ? (
                      <LeaderboardPanel entries={leaderboard} bare />
                    ) : null}
                    {sidebarTab === 'ask' ? <AskAIPanel matchId={matchId} bare /> : null}
                  </div>
                </div>
              </aside>
            </div>

            {/* MOBILE & TABLET Single-Column Tab Views (< lg) */}
            <div className="lg:hidden space-y-4">
              {mobileTab === 'live' ? (
                <div className="space-y-4">
                  {latestSummary ? (
                    <section
                      aria-label="Latest innings highlights"
                      className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5"
                    >
                      <h2 className="text-[11px] font-bold uppercase tracking-wider text-brand-700 flex items-center gap-1.5 mb-1">
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        Latest Match Highlights
                      </h2>
                      <p className="text-xs font-bold text-slate-900">{latestSummary.headline}</p>
                      <ul className="mt-1.5 space-y-0.5 text-xs text-slate-700 list-disc list-inside">
                        {(latestSummary.highlights || []).map((h, idx) => (
                          <li key={idx}>{h}</li>
                        ))}
                      </ul>
                    </section>
                  ) : null}
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Ball-by-Ball Commentary ({balls.length})
                    </h2>
                    <BallFeed balls={balls} loading={false} />
                  </div>
                </div>
              ) : null}

              {mobileTab === 'scorecard' ? <ScorecardPanel match={match} /> : null}

              {mobileTab === 'overs' ? <OverRunChart overs={match?.recentOvers || []} /> : null}

              {mobileTab === 'predict' ? (
                <PredictionPanel
                  matchId={matchId}
                  match={match}
                  myPredictions={myPredictions}
                  onPredictionSaved={handlePredictionSaved}
                />
              ) : null}

              {mobileTab === 'chat' ? (
                <FanChatPanel matchId={matchId} messages={chatMessages} />
              ) : null}

              {mobileTab === 'ranks' ? <LeaderboardPanel entries={leaderboard} /> : null}

              {mobileTab === 'ask' ? <AskAIPanel matchId={matchId} /> : null}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
