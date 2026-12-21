import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle, RefreshCw, WifiOff } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { cacheOfflineSnapshot, readOfflineSnapshot } from '../utils/format.js';
import { Navbar } from '../components/Navbar.jsx';
import { ScoreHeader } from '../components/ScoreHeader.jsx';
import { BallFeed } from '../components/BallFeed.jsx';
import { ScorecardPanel } from '../components/ScorecardPanel.jsx';
import { PredictionPanel } from '../components/PredictionPanel.jsx';
import { LeaderboardPanel } from '../components/LeaderboardPanel.jsx';
import { FanChatPanel } from '../components/FanChatPanel.jsx';
import { AskAIPanel } from '../components/AskAIPanel.jsx';
import { AdminControls } from '../components/AdminControls.jsx';

const TABS = [
  { id: 'live', label: 'Live' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'predict', label: 'Predict' },
  { id: 'chat', label: 'Chat' },
  { id: 'ask', label: 'Ask AI' }
];

export function MatchCentre() {
  const { id } = useParams();
  const matchId = id || 'demo';
  const { user } = useAuth();

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [myPredictions, setMyPredictions] = useState([]);
  const [lastSeq, setLastSeq] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [usingOfflineCache, setUsingOfflineCache] = useState(false);
  const [activeTab, setActiveTab] = useState('live');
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
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      return;
    }
    const permission = await Notification.requestPermission();
    setNotificationsEnabled(permission === 'granted');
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

      setMatch((prev) => {
        if (!prev) return prev;
        const updated = {
          ...prev,
          lastSeq: Math.max(prev.lastSeq || 0, msg.seq),
          cycleNumber: msg.predictionWindow?.cycleNumber ?? incoming.cycleNumber ?? prev.cycleNumber,
          innings: msg.predictionWindow?.innings ?? incoming.innings ?? prev.innings,
          startedOver: msg.predictionWindow?.lockedUpToOver ?? prev.startedOver,
          scorecard: msg.scorecard || incoming.snapshot || prev.scorecard,
          predictionWindow: msg.predictionWindow || prev.predictionWindow,
          lastResult: incoming.resultText || prev.lastResult
        };
        cacheOfflineSnapshot(matchId, updated);
        return updated;
      });

      // Bonus: Wicket browser notification when opted in and live (not replayed)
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

      // Refresh full scorecard tables periodically or on wicket/over end for exact batter/bowler stats
      if (!msg.replayed && (incoming.isWicket || incoming.legalBallNumberInOver === 6 || incoming.inningsEnded)) {
        api
          .getMatch(matchId)
          .then((res) => {
            setMatch(res.match);
            cacheOfflineSnapshot(matchId, res.match);
          })
          .catch(() => {});
        if (user && incoming.legalBallNumberInOver === 6) {
          api
            .getMyPredictions(matchId)
            .then((res) => setMyPredictions(res.predictions || []))
            .catch(() => {});
        }
      }
    },
    [matchId, notificationsEnabled, user]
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

  const handleInningsSummary = useCallback((msg) => {
    if (!msg.summary) return;
    setMatch((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        inningsSummaries: [...(prev.inningsSummaries || []), msg.summary].slice(-10)
      };
    });
  }, []);

  const handlePredictionEvent = useCallback(
    (msg) => {
      if (msg.type === 'prediction_result' && user) {
        api
          .getMyPredictions(matchId)
          .then((res) => setMyPredictions(res.predictions || []))
          .catch(() => {});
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
    [matchId, user]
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

  return (
    <div className="min-h-screen bg-pitch-950 flex flex-col">
      <Navbar
        wsStatus={wsStatus}
        replayedCount={replayedCount}
        notificationsEnabled={notificationsEnabled}
        onToggleNotifications={handleToggleNotifications}
      />

      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 space-y-4">
        {usingOfflineCache ? (
          <div
            role="status"
            className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 flex items-center justify-between gap-2"
          >
            <span className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              You are viewing the cached offline scorecard. Live updates will resume automatically when online.
            </span>
            <button
              type="button"
              onClick={loadInitialData}
              className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 font-semibold hover:bg-amber-500/30"
            >
              Retry
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading match centre">
            <div className="h-44 rounded-2xl bg-pitch-900 border border-pitch-800 animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-8 h-80 rounded-2xl bg-pitch-900 border border-pitch-800 animate-pulse" />
              <div className="lg:col-span-4 h-80 rounded-2xl bg-pitch-900 border border-pitch-800 animate-pulse" />
            </div>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-2xl border border-wicket-500/40 bg-wicket-500/10 p-8 text-center"
          >
            <AlertCircle className="w-8 h-8 text-wicket-400 mx-auto mb-2" aria-hidden="true" />
            <h1 className="text-base font-bold text-white">Unable to load match</h1>
            <p className="text-xs text-slate-300 mt-1">{error}</p>
            <button
              type="button"
              onClick={loadInitialData}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-turf-500 text-pitch-950 text-xs font-semibold hover:bg-turf-400"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Try again
            </button>
          </div>
        ) : (
          <>
            <ScoreHeader match={match} lastSeq={lastSeq} />
            <AdminControls matchId={matchId} onActionDone={loadInitialData} />

            {/* Mobile-first tab switcher */}
            <div
              role="tablist"
              aria-label="Match centre sections"
              className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:hidden"
            >
              {TABS.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  type="button"
                  aria-selected={activeTab === t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 border transition ${
                    activeTab === t.id
                      ? 'bg-turf-500 text-pitch-950 border-turf-400'
                      : 'bg-pitch-900 text-slate-300 border-pitch-800 hover:border-pitch-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Primary column */}
              <div className="lg:col-span-8 space-y-4">
                {/* Desktop view toggles between Live feed & Scorecard */}
                <div className="hidden lg:flex items-center gap-2" role="tablist" aria-label="Main panel view">
                  <button
                    role="tab"
                    type="button"
                    aria-selected={activeTab !== 'scorecard'}
                    onClick={() => setActiveTab('live')}
                    className={`px-4 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      activeTab !== 'scorecard'
                        ? 'bg-turf-500/15 text-turf-400 border-turf-500/40'
                        : 'bg-pitch-900 text-slate-400 border-pitch-800 hover:text-white'
                    }`}
                  >
                    Ball-by-Ball Live Feed
                  </button>
                  <button
                    role="tab"
                    type="button"
                    aria-selected={activeTab === 'scorecard'}
                    onClick={() => setActiveTab('scorecard')}
                    className={`px-4 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      activeTab === 'scorecard'
                        ? 'bg-turf-500/15 text-turf-400 border-turf-500/40'
                        : 'bg-pitch-900 text-slate-400 border-pitch-800 hover:text-white'
                    }`}
                  >
                    Full Scorecard & Summaries
                  </button>
                </div>

                {/* Live Feed */}
                <div className={activeTab === 'live' ? 'block' : 'hidden lg:block'}>
                  {activeTab === 'scorecard' ? null : (
                    <>
                      <PredictionPanel
                        matchId={matchId}
                        match={match}
                        myPredictions={myPredictions}
                        onPredictionSaved={(pred) =>
                          setMyPredictions((prev) => [pred, ...prev])
                        }
                      />
                      <div className="mt-4">
                        <BallFeed balls={balls} loading={false} />
                      </div>
                    </>
                  )}
                </div>

                {/* Scorecard */}
                <div className={activeTab === 'scorecard' ? 'block' : 'hidden'}>
                  <ScorecardPanel match={match} />
                </div>

                {/* Mobile-only dedicated tabs */}
                <div className={activeTab === 'predict' ? 'block space-y-4 lg:hidden' : 'hidden'}>
                  <PredictionPanel
                    matchId={matchId}
                    match={match}
                    myPredictions={myPredictions}
                    onPredictionSaved={(pred) => setMyPredictions((prev) => [pred, ...prev])}
                  />
                  <LeaderboardPanel entries={leaderboard} />
                </div>
                <div className={activeTab === 'chat' ? 'block lg:hidden' : 'hidden'}>
                  <FanChatPanel matchId={matchId} messages={chatMessages} />
                </div>
                <div className={activeTab === 'ask' ? 'block lg:hidden' : 'hidden'}>
                  <AskAIPanel matchId={matchId} />
                </div>
              </div>

              {/* Desktop sticky sidebar */}
              <aside className="hidden lg:flex lg:col-span-4 flex-col gap-4 sticky top-[72px]">
                <AskAIPanel matchId={matchId} />
                <FanChatPanel matchId={matchId} messages={chatMessages} />
                <LeaderboardPanel entries={leaderboard} />
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
