import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Award, Info, RefreshCw, Trophy, WifiOff } from 'lucide-react';
import { api } from '../api/client.js';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { MediaImage, PlayerPortrait, TeamFlag } from '../components/CricketAssets.jsx';

function formatOversCount(legalBalls = 0) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function computeRankingsFromBalls(match, balls) {
  if (!match) return { batters: [], bowlers: [], teams: [], hasData: false };
  const cycle = match.cycleNumber;
  const cycleBalls = [...(balls || [])]
    .filter((b) => cycle == null || b.cycleNumber === cycle)
    .sort((a, b) => a.seq - b.seq);

  if (cycleBalls.length === 0) {
    return { batters: [], bowlers: [], teams: [], hasData: false };
  }

  const batterMap = new Map();
  const bowlerMap = new Map();
  const teamMap = new Map();

  for (const b of cycleBalls) {
    const extrasType = b.extras?.type || b.extrasType || 'none';
    const runsOffBat = b.runsOffBat ?? b.batterRuns ?? 0;
    const totalRuns = b.totalRuns ?? 0;
    const isLegal = b.isLegal !== false;
    const isWicket = Boolean(b.isWicket);
    const dismissalType = b.wicketType || b.dismissalType || 'bowled';

    // Team aggregation (per innings & battingTeam)
    const tKey = `${b.innings}-${b.battingTeam}`;
    const tm = teamMap.get(tKey) || {
      team: b.battingTeam,
      innings: b.innings,
      runs: 0,
      wickets: 0,
      legalBalls: 0
    };
    tm.runs += totalRuns;
    if (isWicket) tm.wickets += 1;
    if (isLegal) tm.legalBalls += 1;
    teamMap.set(tKey, tm);

    // Batter aggregation (wide does not count as ball faced)
    if (b.batter) {
      const btKey = `${b.innings}-${b.batter}`;
      const bt = batterMap.get(btKey) || {
        name: b.batter,
        team: b.battingTeam,
        innings: b.innings,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0
      };
      if (extrasType !== 'wide') {
        bt.balls += 1;
        bt.runs += runsOffBat;
        if (runsOffBat === 4) bt.fours += 1;
        if (runsOffBat === 6) bt.sixes += 1;
      }
      batterMap.set(btKey, bt);
    }

    // Bowler aggregation (byes & legByes do not count against bowler)
    if (b.bowler) {
      const bwKey = `${b.innings}-${b.bowler}`;
      const bw = bowlerMap.get(bwKey) || {
        name: b.bowler,
        team: b.bowlingTeam,
        innings: b.innings,
        legalBalls: 0,
        runs: 0,
        wickets: 0
      };
      if (extrasType !== 'bye' && extrasType !== 'legBye') {
        bw.runs += totalRuns;
      }
      if (isLegal) {
        bw.legalBalls += 1;
      }
      if (isWicket && dismissalType !== 'runOut') {
        bw.wickets += 1;
      }
      bowlerMap.set(bwKey, bw);
    }
  }

  // Batters: runs DESC, then strike rate DESC
  const batters = Array.from(batterMap.values())
    .map((b) => ({
      ...b,
      strikeRate: b.balls > 0 ? Number(((b.runs * 100) / b.balls).toFixed(2)) : 0
    }))
    .sort(
      (a, b) =>
        b.runs - a.runs ||
        b.strikeRate - a.strikeRate ||
        String(a.name).localeCompare(String(b.name))
    );

  // Bowlers: wickets DESC, then lower economy ASC
  const bowlers = Array.from(bowlerMap.values())
    .map((bw) => ({
      ...bw,
      overs: formatOversCount(bw.legalBalls),
      economy: bw.legalBalls > 0 ? Number(((bw.runs * 6) / bw.legalBalls).toFixed(2)) : 0
    }))
    .sort(
      (a, b) =>
        b.wickets - a.wickets ||
        a.economy - b.economy ||
        a.runs - b.runs ||
        String(a.name).localeCompare(String(b.name))
    );

  // Teams: run rate DESC
  const teams = Array.from(teamMap.values())
    .map((tm) => ({
      ...tm,
      overs: formatOversCount(tm.legalBalls),
      runRate: tm.legalBalls > 0 ? Number(((tm.runs * 6) / tm.legalBalls).toFixed(2)) : 0
    }))
    .sort((a, b) => b.runRate - a.runRate || b.runs - a.runs);

  return { batters, bowlers, teams, hasData: true };
}

export function RankingsPage() {
  const matchId = 'demo';
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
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

      let initialBalls = [...(m?.recentBalls || [])];
      if ((m?.lastSeq || 0) > initialBalls.length) {
        try {
          const ballsRes = await api.getBalls(matchId, Math.max(0, (m.lastSeq || 0) - 260));
          if (Array.isArray(ballsRes?.balls) && ballsRes.balls.length > 0) {
            initialBalls = ballsRes.balls;
          }
        } catch {
          // keep recentBalls fallback
        }
      }
      setBalls(initialBalls);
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
  }, []);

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

  const { batters, bowlers, teams, hasData } = useMemo(
    () => computeRankingsFromBalls(match, balls),
    [match, balls]
  );

  const isDisconnected = wsStatus === 'offline' || wsStatus === 'reconnecting';

  const tabs = [
    { id: 'batters', label: 'Batters', count: batters.length },
    { id: 'bowlers', label: 'Bowlers', count: bowlers.length },
    { id: 'teams', label: 'Teams', count: teams.length }
  ];

  const rulesText = {
    batters: 'Batters ranked by runs (highest first), then strike rate.',
    bowlers: 'Bowlers ranked by wickets (highest first), then lower economy.',
    teams: 'Teams ranked by run rate (highest first).'
  };

  const activeTopThree =
    activeTab === 'batters'
      ? batters.slice(0, 3)
      : activeTab === 'bowlers'
      ? bowlers.slice(0, 3)
      : teams.slice(0, 3);

  return (
    <div className="min-h-screen bg-[#F1F5FF] text-[#111D48] flex flex-col overflow-x-hidden">
      <Navbar wsStatus={wsStatus} replayedCount={replayedCount} />

      <main
        id="main-content"
        className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-5 py-5 pb-24 md:pb-10 space-y-5"
      >
        {/* 1. SMALL BANNER */}
        <header className="relative overflow-hidden rounded-[16px] bg-[#0B1220] text-white shadow-surface">
          <MediaImage
            src="/images/stadiums/wankhede-night.webp"
            alt="Floodlit cricket stadium at night"
            width={1400}
            height={360}
            priority
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#080F26]/95 via-[#0B1538]/88 to-[#111D48]/92"
            aria-hidden="true"
          />
          <div className="relative z-10 px-5 py-4 sm:px-6 sm:py-5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EF233C] text-white text-[10px] font-bold uppercase tracking-wider">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-white animate-pulse motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  LIVE
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-bold uppercase tracking-wider">
                  Simulated match
                </span>
              </div>
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-white">
                Match Rankings
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to={`/matches/${matchId}`}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#FFD600] to-[#FF9800] text-[#111D48] text-xs font-extrabold"
              >
                Match Centre
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={loadData}
                aria-label="Refresh match rankings"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/25 bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Refresh</span>
              </button>
            </div>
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

        {/* 2. TABS: BATTERS, BOWLERS, TEAMS */}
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

        {/* Loading / Error / No Rankings Yet / Content */}
        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading match rankings">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-28 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none"
                />
              ))}
            </div>
            <div className="h-64 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none" />
          </div>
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
        ) : !hasData ? (
          <div className="rounded-[16px] border border-[#DCE4F2] bg-white p-10 text-center space-y-2 shadow-surface">
            <Trophy className="w-8 h-8 text-[#FFB800] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#111D48]">No rankings yet</h2>
            <p className="text-xs text-[#475569]">
              Match rankings will appear as soon as the first deliveries are bowled.
            </p>
          </div>
        ) : (
          <>
            {/* 3. TOP 3 HIGHLIGHT CARDS */}
            <section
              aria-label={`Top ${activeTab}`}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3.5"
            >
              {activeTopThree.map((item, idx) => {
                const rank = idx + 1;
                const accent =
                  rank === 1
                    ? 'border-amber-400 bg-gradient-to-br from-amber-50/70 to-white'
                    : rank === 2
                    ? 'border-slate-300 bg-gradient-to-br from-slate-100/70 to-white'
                    : 'border-orange-300 bg-gradient-to-br from-orange-50/60 to-white';
                const badgeCls =
                  rank === 1
                    ? 'bg-amber-500 text-white'
                    : rank === 2
                    ? 'bg-slate-600 text-white'
                    : 'bg-orange-600 text-white';

                return (
                  <article
                    key={activeTab === 'teams' ? `${item.innings}-${item.team}` : `${item.innings}-${item.name}`}
                    className={`rounded-[16px] border shadow-surface p-4 flex items-center justify-between gap-3 ${accent}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-full inline-flex items-center justify-center font-display font-extrabold text-xs shrink-0 ${badgeCls}`}
                      >
                        #{rank}
                      </span>
                      {activeTab === 'teams' ? (
                        <TeamFlag teamName={item.team} size="md" />
                      ) : (
                        <PlayerPortrait name={item.name} team={item.team} size="md" />
                      )}
                      <div className="min-w-0">
                        <p className="font-display font-bold text-sm sm:text-base text-[#111D48] truncate">
                          {activeTab === 'teams' ? item.team : item.name}
                        </p>
                        <p className="text-[11px] text-[#64748B] truncate">
                          {activeTab === 'teams' ? `Innings ${item.innings}` : `${item.team} · Inn ${item.innings}`}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      {activeTab === 'batters' ? (
                        <>
                          <div className="font-display font-extrabold text-2xl text-[#111D48]">
                            {item.runs}
                          </div>
                          <div className="text-[11px] text-[#475569]">SR {item.strikeRate.toFixed(1)}</div>
                        </>
                      ) : activeTab === 'bowlers' ? (
                        <>
                          <div className="font-display font-extrabold text-2xl text-[#111D48]">
                            {item.wickets}/{item.runs}
                          </div>
                          <div className="text-[11px] text-[#475569]">Econ {item.economy.toFixed(2)}</div>
                        </>
                      ) : (
                        <>
                          <div className="font-display font-extrabold text-2xl text-[#111D48]">
                            {item.runRate.toFixed(2)}
                          </div>
                          <div className="text-[11px] text-[#475569]">
                            {item.runs}/{item.wickets} ({item.overs})
                          </div>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>

            {/* 4. FULL RANKING TABLE BELOW */}
            <section className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface overflow-hidden">
              <div className="px-4 py-3 bg-[#F8FAFF] border-b border-[#DCE4F2] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#111D48]">
                  <Award className="w-4 h-4 text-[#007BFF]" aria-hidden="true" />
                  {rulesText[activeTab]}
                </span>
                <span className="text-[11px] text-[#64748B]">
                  Match rankings only — not official ICC rankings.
                </span>
              </div>

              {activeTab === 'batters' ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-[#DCE4F2] text-[11px] uppercase tracking-wider text-[#64748B] bg-white">
                        <th className="py-3 px-4">Rank</th>
                        <th className="py-3 px-4">Player</th>
                        <th className="py-3 px-4">Team</th>
                        <th className="py-3 px-3 text-right">Runs</th>
                        <th className="py-3 px-3 text-right">Balls</th>
                        <th className="py-3 px-3 text-right">4s</th>
                        <th className="py-3 px-3 text-right">6s</th>
                        <th className="py-3 px-4 text-right">Strike Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE4F2] tabular-nums">
                      {batters.map((b, idx) => (
                        <tr key={`${b.innings}-${b.name}`} className="hover:bg-[#F8FAFF]">
                          <td className="py-3 px-4 font-display font-extrabold text-[#111D48]">#{idx + 1}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <PlayerPortrait name={b.name} team={b.team} size="sm" />
                              <span className="font-bold text-[#111D48] whitespace-nowrap">{b.name}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#475569] whitespace-nowrap">
                            {b.team} (Inn {b.innings})
                          </td>
                          <td className="py-3 px-3 text-right font-display font-extrabold text-base text-[#111D48]">
                            {b.runs}
                          </td>
                          <td className="py-3 px-3 text-right text-[#475569]">{b.balls}</td>
                          <td className="py-3 px-3 text-right text-[#475569]">{b.fours}</td>
                          <td className="py-3 px-3 text-right text-[#475569]">{b.sixes}</td>
                          <td className="py-3 px-4 text-right font-semibold text-[#007BFF]">
                            {b.strikeRate.toFixed(1)}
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
                        <th className="py-3 px-4">Player</th>
                        <th className="py-3 px-4">Team</th>
                        <th className="py-3 px-3 text-right">Overs</th>
                        <th className="py-3 px-3 text-right">Runs</th>
                        <th className="py-3 px-3 text-right">Wickets</th>
                        <th className="py-3 px-4 text-right">Economy</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE4F2] tabular-nums">
                      {bowlers.map((bw, idx) => (
                        <tr key={`${bw.innings}-${bw.name}`} className="hover:bg-[#F8FAFF]">
                          <td className="py-3 px-4 font-display font-extrabold text-[#111D48]">#{idx + 1}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <PlayerPortrait name={bw.name} team={bw.team} size="sm" />
                              <span className="font-bold text-[#111D48] whitespace-nowrap">{bw.name}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#475569] whitespace-nowrap">
                            {bw.team} (Inn {bw.innings})
                          </td>
                          <td className="py-3 px-3 text-right text-[#475569]">{bw.overs}</td>
                          <td className="py-3 px-3 text-right text-[#475569]">{bw.runs}</td>
                          <td className="py-3 px-3 text-right font-display font-extrabold text-base text-[#111D48]">
                            {bw.wickets}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-[#007BFF]">
                            {bw.economy.toFixed(2)}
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
                      {teams.map((tm, idx) => (
                        <tr key={`${tm.innings}-${tm.team}`} className="hover:bg-[#F8FAFF]">
                          <td className="py-3 px-4 font-display font-extrabold text-[#111D48]">#{idx + 1}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <TeamFlag teamName={tm.team} size="sm" />
                              <span className="font-bold text-[#111D48] whitespace-nowrap">
                                {tm.team} (Inn {tm.innings})
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right font-display font-extrabold text-base text-[#111D48]">
                            {tm.runs}/{tm.wickets}
                          </td>
                          <td className="py-3 px-3 text-right text-[#475569]">{tm.overs}</td>
                          <td className="py-3 px-4 text-right font-semibold text-[#007BFF]">
                            {tm.runRate.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Ranking Rules Note */}
            <footer className="rounded-xl border border-[#DCE4F2] bg-white px-4 py-3 text-xs text-[#475569] flex items-center gap-2">
              <Info className="w-4 h-4 text-[#007BFF] shrink-0" aria-hidden="true" />
              <span>
                <strong>Ranking rules:</strong> Batters by runs then strike rate; Bowlers by wickets then lower economy; Teams by run rate. Derived from simulated match ball-by-ball data — not official ICC rankings.
              </span>
            </footer>
          </>
        )}
      </main>

      <Footer />
      <MobileBottomNav />
    </div>
  );
}
