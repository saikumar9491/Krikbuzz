import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, RefreshCw, Trophy, WifiOff } from 'lucide-react';
import { api } from '../api/client.js';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { PlayerPortrait, TeamFlag } from '../components/CricketAssets.jsx';

export function RankingsPage() {
  const matchId = 'demo';
  const [match, setMatch] = useState(null);
  const [lastSeq, setLastSeq] = useState(0);
  const [activeTab, setActiveTab] = useState('batters');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const res = await api.getMatch(matchId);
      const m = res?.match || null;
      setMatch(m);
      setLastSeq(m?.lastSeq || 0);
    } catch (err) {
      setError(err.message || 'Unable to load match rankings.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleBall = useCallback((msg) => {
    const incoming = msg?.ball;
    if (!incoming) return;
    setLastSeq((prev) => Math.max(prev, msg.seq));

    setMatch((prev) => {
      if (!prev) return prev;
      const nextCycle =
        msg.predictionWindow?.cycleNumber ?? incoming.cycleNumber ?? prev.cycleNumber;
      const nextInnings = msg.predictionWindow?.innings ?? incoming.innings ?? prev.innings;
      const nextScorecard = msg.scorecard || incoming.snapshot || prev.scorecard;

      let nextInningsData = prev.inningsData || [];
      if (msg.activeInnings) {
        const base = nextCycle !== prev.cycleNumber ? [] : nextInningsData;
        const exists = base.some((i) => i.innings === msg.activeInnings.innings);
        nextInningsData = exists
          ? base.map((i) => (i.innings === msg.activeInnings.innings ? msg.activeInnings : i))
          : [...base, msg.activeInnings];
      }

      return {
        ...prev,
        lastSeq: Math.max(prev.lastSeq || 0, msg.seq),
        cycleNumber: nextCycle,
        innings: nextInnings,
        scorecard: nextScorecard,
        inningsData: nextInningsData
      };
    });
  }, []);

  const handleSync = useCallback(() => {
    api
      .getMatch(matchId)
      .then((res) => {
        if (res?.match) setMatch(res.match);
      })
      .catch(() => {});
  }, [matchId]);

  const { status: wsStatus, replayedCount } = useMatchSocket({
    matchId,
    initialSeq: lastSeq,
    enabled: !loading && !error && Boolean(match),
    onBall: handleBall,
    onSync: handleSync
  });

  const batterRankings = useMemo(() => {
    const rows = (match?.inningsData || []).flatMap((inn) =>
      (inn.batters || []).map((b) => ({
        ...b,
        team: b.team || inn.battingTeam,
        innings: inn.innings
      }))
    );
    return rows.sort(
      (a, b) =>
        (b.runs ?? 0) - (a.runs ?? 0) ||
        (b.strikeRate ?? 0) - (a.strikeRate ?? 0) ||
        (a.balls ?? 0) - (b.balls ?? 0) ||
        (b.fours ?? 0) - (a.fours ?? 0) ||
        String(a.name || '').localeCompare(String(b.name || ''))
    );
  }, [match]);

  const bowlerRankings = useMemo(() => {
    const rows = (match?.inningsData || []).flatMap((inn) =>
      (inn.bowlers || []).map((bw) => ({
        ...bw,
        team: bw.team || inn.bowlingTeam,
        innings: inn.innings
      }))
    );
    return rows.sort(
      (a, b) =>
        (b.wickets ?? 0) - (a.wickets ?? 0) ||
        (a.economy ?? 0) - (b.economy ?? 0) ||
        (a.runsConceded ?? 0) - (b.runsConceded ?? 0) ||
        (b.legalBalls ?? 0) - (a.legalBalls ?? 0) ||
        String(a.name || '').localeCompare(String(b.name || ''))
    );
  }, [match]);

  const teamRankings = useMemo(() => {
    const rows = (match?.inningsData || []).map((inn) => ({
      team: inn.battingTeam,
      innings: inn.innings,
      runs: inn.runs ?? 0,
      wickets: inn.wickets ?? 0,
      overs: inn.overs || '0.0',
      runRate: inn.runRate ?? 0
    }));
    return rows.sort(
      (a, b) =>
        b.runs - a.runs ||
        b.runRate - a.runRate ||
        a.wickets - b.wickets
    );
  }, [match]);

  const hasStarted =
    Boolean(match) &&
    ((match.lastSeq ?? 0) > 0 ||
      batterRankings.some((b) => (b.balls ?? 0) > 0) ||
      bowlerRankings.some((bw) => (bw.legalBalls ?? 0) > 0));

  const isDisconnected = wsStatus === 'offline' || wsStatus === 'reconnecting';

  const tabs = [
    { id: 'batters', label: 'Batters', count: batterRankings.length },
    { id: 'bowlers', label: 'Bowlers', count: bowlerRankings.length },
    { id: 'teams', label: 'Teams', count: teamRankings.length }
  ];

  const sortOrderNotes = {
    batters: 'Sorted by Runs (desc), Strike Rate (desc), Balls faced (asc), Fours (desc), Name (asc).',
    bowlers: 'Sorted by Wickets (desc), Economy (asc), Runs conceded (asc), Overs (desc), Name (asc).',
    teams: 'Sorted by Total Runs (desc), Run Rate (desc), Wickets lost (asc).'
  };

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
                Match Rankings
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold uppercase tracking-wider">
                Simulated Match
              </span>
            </div>
            <p className="text-xs text-[#475569] mt-0.5">
              Live rankings calculated from {match?.title || 'India vs Australia'} ball-by-ball data (not official ICC rankings).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/matches/${matchId}`}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111D48] text-white text-xs font-bold hover:bg-[#1a2b66] transition"
            >
              Match Centre
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={loadData}
              aria-label="Refresh rankings"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#DCE4F2] bg-white hover:border-[#007BFF] text-xs font-semibold text-[#111D48] transition"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        {isDisconnected && !loading && !error ? (
          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 flex items-center gap-2 font-semibold"
          >
            <WifiOff className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span>Live connection interrupted — rankings will resync automatically.</span>
          </div>
        ) : null}

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Rankings categories"
          className="rounded-[16px] bg-white border border-[#DCE4F2] shadow-surface p-2 flex items-center gap-2 overflow-x-auto no-scrollbar"
        >
          {tabs.map((t) => {
            const selected = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[44px] shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007BFF] ${
                  selected
                    ? 'bg-[#111D48] text-white'
                    : 'bg-[#F8FAFF] text-[#334155] border border-[#DCE4F2] hover:border-[#007BFF]'
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${
                    selected ? 'bg-white/20 text-white' : 'bg-[#E2E8F0] text-[#111D48]'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div
            className="h-72 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none"
            aria-busy="true"
            aria-label="Loading rankings"
          />
        ) : error ? (
          <div
            role="alert"
            className="rounded-[16px] border border-red-200 bg-white p-10 text-center space-y-3 shadow-surface"
          >
            <AlertCircle className="w-9 h-9 text-[#EF233C] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#111D48]">Unable to load rankings</h2>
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
        ) : !hasStarted ? (
          <div className="rounded-[16px] border border-[#DCE4F2] bg-white p-10 text-center space-y-2 shadow-surface">
            <Trophy className="w-8 h-8 text-[#FFB800] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#111D48]">Nothing yet</h2>
            <p className="text-xs text-[#475569]">
              Match rankings will appear as soon as the first deliveries are bowled.
            </p>
          </div>
        ) : (
          <section className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface overflow-hidden">
            <div className="px-4 py-2.5 bg-[#F8FAFF] border-b border-[#DCE4F2] text-[11px] text-[#475569]">
              {sortOrderNotes[activeTab]}
            </div>

            {activeTab === 'batters' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#DCE4F2] text-[11px] uppercase tracking-wider text-[#64748B] bg-white">
                      <th className="py-3 px-4">Rank</th>
                      <th className="py-3 px-4">Batter</th>
                      <th className="py-3 px-3 text-right">R</th>
                      <th className="py-3 px-3 text-right">B</th>
                      <th className="py-3 px-3 text-right">4s</th>
                      <th className="py-3 px-3 text-right">6s</th>
                      <th className="py-3 px-4 text-right">SR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE4F2] tabular-nums">
                    {batterRankings.map((b, idx) => (
                      <tr key={`${b.innings}-${b.name}`} className="hover:bg-[#F8FAFF]">
                        <td className="py-3 px-4 font-display font-extrabold text-[#111D48]">#{idx + 1}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <PlayerPortrait name={b.name} team={b.team} size="sm" />
                            <div className="min-w-0">
                              <span className="font-bold text-[#111D48] block truncate">{b.name}</span>
                              <span className="text-[10px] text-[#64748B]">
                                {b.team} · Inn {b.innings}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-display font-extrabold text-base text-[#111D48]">
                          {b.runs ?? 0}
                        </td>
                        <td className="py-3 px-3 text-right text-[#475569]">{b.balls ?? 0}</td>
                        <td className="py-3 px-3 text-right text-[#475569]">{b.fours ?? 0}</td>
                        <td className="py-3 px-3 text-right text-[#475569]">{b.sixes ?? 0}</td>
                        <td className="py-3 px-4 text-right font-semibold text-[#007BFF]">
                          {Number(b.strikeRate || 0).toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : activeTab === 'bowlers' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#DCE4F2] text-[11px] uppercase tracking-wider text-[#64748B] bg-white">
                      <th className="py-3 px-4">Rank</th>
                      <th className="py-3 px-4">Bowler</th>
                      <th className="py-3 px-3 text-right">W</th>
                      <th className="py-3 px-3 text-right">R</th>
                      <th className="py-3 px-3 text-right">Ov</th>
                      <th className="py-3 px-4 text-right">Econ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE4F2] tabular-nums">
                    {bowlerRankings.map((bw, idx) => (
                      <tr key={`${bw.innings}-${bw.name}`} className="hover:bg-[#F8FAFF]">
                        <td className="py-3 px-4 font-display font-extrabold text-[#111D48]">#{idx + 1}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <PlayerPortrait name={bw.name} team={bw.team} size="sm" />
                            <div className="min-w-0">
                              <span className="font-bold text-[#111D48] block truncate">{bw.name}</span>
                              <span className="text-[10px] text-[#64748B]">
                                {bw.team} · Inn {bw.innings}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-display font-extrabold text-base text-[#111D48]">
                          {bw.wickets ?? 0}
                        </td>
                        <td className="py-3 px-3 text-right text-[#475569]">{bw.runsConceded ?? 0}</td>
                        <td className="py-3 px-3 text-right text-[#475569]">{bw.overs || '0.0'}</td>
                        <td className="py-3 px-4 text-right font-semibold text-[#007BFF]">
                          {Number(bw.economy || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#DCE4F2] text-[11px] uppercase tracking-wider text-[#64748B] bg-white">
                      <th className="py-3 px-4">Rank</th>
                      <th className="py-3 px-4">Team</th>
                      <th className="py-3 px-3 text-right">Score</th>
                      <th className="py-3 px-3 text-right">Overs</th>
                      <th className="py-3 px-4 text-right">Run Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE4F2] tabular-nums">
                    {teamRankings.map((tm, idx) => (
                      <tr key={`${tm.innings}-${tm.team}`} className="hover:bg-[#F8FAFF]">
                        <td className="py-3 px-4 font-display font-extrabold text-[#111D48]">#{idx + 1}</td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <TeamFlag teamName={tm.team} size="sm" />
                            <div>
                              <span className="font-bold text-[#111D48] block">{tm.team}</span>
                              <span className="text-[10px] text-[#64748B]">Innings {tm.innings}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-display font-extrabold text-base text-[#111D48]">
                          {tm.runs}/{tm.wickets}
                        </td>
                        <td className="py-3 px-3 text-right text-[#475569]">{tm.overs}</td>
                        <td className="py-3 px-4 text-right font-semibold text-[#007BFF]">
                          {Number(tm.runRate || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
