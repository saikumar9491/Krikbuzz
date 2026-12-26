import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Flame, Newspaper, RefreshCw, Trophy, WifiOff } from 'lucide-react';
import { api } from '../api/client.js';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { formatBallOverLabel } from '../utils/format.js';

function buildMatchNews({ match, balls }) {
  if (!match) return [];
  const cycle = match.cycleNumber;
  const cycleBalls = [...(balls || [])]
    .filter((b) => cycle == null || b.cycleNumber === cycle)
    .sort((a, b) => a.seq - b.seq);

  if (cycleBalls.length === 0) return [];

  const items = [];
  const batterTotals = new Map();

  for (const b of cycleBalls) {
    const overLabel = formatBallOverLabel(b);

    // Track fifty / hundred milestones from persisted ball-by-ball runs
    if (b.batter && (b.extrasType || 'none') !== 'wide') {
      const key = `${b.innings}-${b.batter}`;
      const prevRuns = batterTotals.get(key) || 0;
      const nextRuns = prevRuns + (b.batterRuns ?? 0);
      batterTotals.set(key, nextRuns);
      if (prevRuns < 50 && nextRuns >= 50) {
        items.push({
          id: `fifty-${b.seq}`,
          seq: b.seq,
          badge: 'Milestone',
          badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
          overText: `Inn ${b.innings} · ${overLabel}`,
          headline: `Fifty for ${b.batter}!`,
          detail: `${b.batter} reaches ${nextRuns} runs for ${b.battingTeam} against ${b.bowlingTeam}.`
        });
      }
      if (prevRuns < 100 && nextRuns >= 100) {
        items.push({
          id: `hundred-${b.seq}`,
          seq: b.seq,
          badge: 'Century',
          badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
          overText: `Inn ${b.innings} · ${overLabel}`,
          headline: `Century for ${b.batter}!`,
          detail: `${b.batter} crosses ${nextRuns} runs for ${b.battingTeam}.`
        });
      }
    }

    if (b.isWicket) {
      items.push({
        id: `wkt-${b.seq}`,
        seq: b.seq,
        badge: 'Wicket',
        badgeClass: 'bg-red-100 text-red-800 border-red-200',
        overText: `Inn ${b.innings} · ${overLabel}`,
        headline: `${b.bowler} dismisses ${b.batter} (${b.dismissalType || 'out'})`,
        detail: `${b.battingTeam} moves to ${b.snapshot?.runs ?? 0}/${b.snapshot?.wickets ?? 0}.`
      });
    }

    if (b.inningsEnded) {
      items.push({
        id: `inn-end-${b.seq}`,
        seq: b.seq + 0.1,
        badge: 'Innings End',
        badgeClass: 'bg-blue-100 text-blue-800 border-blue-200',
        overText: `Inn ${b.innings} · ${overLabel}`,
        headline: `${b.battingTeam} finishes Innings ${b.innings} on ${b.snapshot?.runs ?? 0}/${b.snapshot?.wickets ?? 0}`,
        detail: `Completed in ${b.snapshot?.overs || '20.0'} overs at a run rate of ${Number(b.snapshot?.runRate || 0).toFixed(2)}.`
      });
    }

    if (b.matchEnded && b.resultText) {
      items.push({
        id: `result-${b.seq}`,
        seq: b.seq + 0.2,
        badge: 'Match Result',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
        overText: `Inn ${b.innings} · ${overLabel}`,
        headline: b.resultText,
        detail: `Simulated T20 cycle #${b.cycleNumber} concluded at ${match.venue || 'Wankhede Stadium, Mumbai'}.`
      });
    }
  }

  // Big overs (>= 12 runs) in the current cycle
  const overLastSeq = new Map();
  for (const b of cycleBalls) {
    overLastSeq.set(`${b.innings}-${b.over}`, b.seq);
  }
  for (const o of match.recentOvers || []) {
    if (o.cycleNumber === cycle && (o.runs ?? 0) >= 12) {
      const seq = overLastSeq.get(`${o.innings}-${o.over}`) || 0;
      items.push({
        id: `big-over-${o.innings}-${o.over}`,
        seq: seq + 0.05,
        badge: 'Big Over',
        badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
        overText: `Inn ${o.innings} · Over ${o.over}`,
        headline: `${o.runs} runs taken from Over ${o.over}`,
        detail: `${o.battingTeam} scored ${o.runs} runs off ${o.bowler}${o.wickets ? ` (${o.wickets} wkt)` : ''}.`
      });
    }
  }

  return items.sort((a, b) => b.seq - a.seq);
}

export function NewsPage() {
  const matchId = 'demo';
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [lastSeq, setLastSeq] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const res = await api.getMatch(matchId);
      const m = res?.match || null;
      setMatch(m);
      setLastSeq(m?.lastSeq || 0);
      let initialBalls = [...(m?.recentBalls || [])];
      if ((m?.lastSeq || 0) > initialBalls.length) {
        try {
          const ballsRes = await api.getBalls(matchId, Math.max(0, (m.lastSeq || 0) - 260));
          if (Array.isArray(ballsRes?.balls) && ballsRes.balls.length > 0) {
            initialBalls = ballsRes.balls;
          }
        } catch {
          // keep recentBalls
        }
      }
      setBalls(initialBalls);
    } catch (err) {
      setError(err.message || 'Unable to load match news.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBall = useCallback(
    (msg) => {
      const incoming = msg?.ball;
      if (!incoming) return;
      setLastSeq((prev) => Math.max(prev, msg.seq));

      let cycleChanged = false;
      setMatch((prev) => {
        if (!prev) return prev;
        const nextCycle =
          msg.predictionWindow?.cycleNumber ?? incoming.cycleNumber ?? prev.cycleNumber;
        if (nextCycle !== prev.cycleNumber) cycleChanged = true;
        return {
          ...prev,
          lastSeq: Math.max(prev.lastSeq || 0, msg.seq),
          cycleNumber: nextCycle,
          innings: msg.predictionWindow?.innings ?? incoming.innings ?? prev.innings,
          scorecard: msg.scorecard || incoming.snapshot || prev.scorecard
        };
      });

      setBalls((prev) => {
        if (cycleChanged) return [incoming];
        if (prev.some((b) => b.seq === msg.seq)) return prev;
        return [...prev, incoming].slice(-260);
      });

      if (!msg.replayed && (cycleChanged || incoming.legalBallNumberInOver === 6 || incoming.inningsEnded)) {
        api
          .getMatch(matchId)
          .then((res) => {
            if (res?.match) setMatch(res.match);
          })
          .catch(() => {});
      }
    },
    [matchId]
  );

  const handleSync = useCallback(() => {
    loadData();
  }, [loadData]);

  const { status: wsStatus, replayedCount } = useMatchSocket({
    matchId,
    initialSeq: lastSeq,
    enabled: !loading && !error && Boolean(match),
    onBall: handleBall,
    onSync: handleSync
  });

  const newsItems = useMemo(() => buildMatchNews({ match, balls }), [match, balls]);
  const isDisconnected = wsStatus === 'offline' || wsStatus === 'reconnecting';

  return (
    <div className="min-h-screen bg-[#F1F5FF] text-[#111D48] flex flex-col overflow-x-hidden">
      <Navbar wsStatus={wsStatus} replayedCount={replayedCount} />

      <main
        id="main-content"
        className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-5 py-5 pb-24 md:pb-10 space-y-4"
      >
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#111D48] tracking-tight">
                Match News
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold uppercase tracking-wider">
                From the simulated match
              </span>
            </div>
            <p className="text-xs text-[#475569] mt-0.5">
              Factual updates generated from live {match?.title || 'India vs Australia'} match events, newest first.
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            aria-label="Refresh match news"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#DCE4F2] bg-white hover:border-[#007BFF] text-xs font-semibold text-[#111D48] transition"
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
            <span>Live connection interrupted — news updates will resume automatically.</span>
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading match news">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-24 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-[16px] border border-red-200 bg-white p-10 text-center space-y-3 shadow-surface"
          >
            <AlertCircle className="w-9 h-9 text-[#EF233C] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#111D48]">Unable to load match news</h2>
            <p className="text-xs text-[#475569]">{error}</p>
            <button
              type="button"
              onClick={loadData}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#007BFF] text-white text-xs font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : newsItems.length === 0 ? (
          <div className="rounded-[16px] border border-[#DCE4F2] bg-white p-10 text-center space-y-2 shadow-surface">
            <Newspaper className="w-8 h-8 text-[#007BFF] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#111D48]">Nothing yet</h2>
            <p className="text-xs text-[#475569]">
              Key match moments (wickets, fifties, big overs, innings breaks, and results) will appear here as play unfolds.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {newsItems.map((item) => (
              <li
                key={item.id}
                className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider ${item.badgeClass}`}
                    >
                      {item.badge}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#F1F5FF] text-[#111D48] font-mono text-[11px] font-bold tabular-nums">
                      {item.overText}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                      From the simulated match
                    </span>
                  </div>
                  <h2 className="font-display font-bold text-base sm:text-lg text-[#111D48]">
                    {item.headline}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475569]">{item.detail}</p>
                </div>

                <Link
                  to={`/matches/${matchId}`}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full border border-[#DCE4F2] bg-[#F8FAFF] hover:border-[#007BFF] text-xs font-bold text-[#111D48] shrink-0 transition"
                >
                  Match Centre
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
