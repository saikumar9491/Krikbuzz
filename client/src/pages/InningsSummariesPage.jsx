import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Clock,
  Flame,
  RefreshCw,
  Sparkles,
  Trophy,
  Zap
} from 'lucide-react';
import { api } from '../api/client.js';
import { useMatchSocket } from '../hooks/useMatchSocket.js';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
import { MobileBottomNav } from '../components/MobileBottomNav.jsx';
import { MediaImage, PlayerPortrait, TeamFlag } from '../components/CricketAssets.jsx';

export function InningsSummariesPage() {
  const matchId = 'demo';
  const [match, setMatch] = useState(null);
  const [selectedInnings, setSelectedInnings] = useState(1);
  const [lastSeq, setLastSeq] = useState(0);
  const [loading, setLoading] = useState(true);
  const [generatingInnings, setGeneratingInnings] = useState(null);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const res = await api.getMatch(matchId);
      const m = res?.match || null;
      setMatch(m);
      setLastSeq(m?.lastSeq || 0);
      if (m) {
        const cycleSummaries = (m.inningsSummaries || []).filter(
          (s) => s.cycleNumber === m.cycleNumber
        );
        if (cycleSummaries.length > 0) {
          setSelectedInnings(cycleSummaries[cycleSummaries.length - 1].innings);
        } else {
          setSelectedInnings(m.innings || 1);
        }
      }
    } catch (err) {
      setError(err.message || 'Unable to load innings summaries.');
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

      if (!msg.replayed && incoming.inningsEnded) {
        setGeneratingInnings(incoming.innings);
        setSelectedInnings(incoming.innings);
      }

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
          inningsData: nextInningsData,
          inningsSummaries: nextCycle !== prev.cycleNumber ? [] : prev.inningsSummaries
        };
      });
    },
    []
  );

  const handleInningsSummary = useCallback((msg) => {
    if (!msg?.summary) return;
    setGeneratingInnings((cur) => (cur === msg.summary.innings ? null : cur));
    setMatch((prev) => {
      if (!prev) return prev;
      const existing = prev.inningsSummaries || [];
      const filtered = existing.filter(
        (s) => !(s.cycleNumber === msg.summary.cycleNumber && s.innings === msg.summary.innings)
      );
      return {
        ...prev,
        inningsSummaries: [...filtered, msg.summary]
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
    onInningsSummary: handleInningsSummary,
    onSync: handleSync
  });

  const cycleSummaries = useMemo(() => {
    if (!match) return [];
    return (match.inningsSummaries || []).filter((s) => s.cycleNumber === match.cycleNumber);
  }, [match]);

  const activeSummary = useMemo(() => {
    return cycleSummaries.find((s) => s.innings === selectedInnings) || null;
  }, [cycleSummaries, selectedInnings]);

  const activeInningsData = useMemo(() => {
    return (match?.inningsData || []).find((i) => i.innings === selectedInnings) || null;
  }, [match, selectedInnings]);

  // Grounded fallback stats from inningsData & recentOvers so cards always match the scorecard
  const topScorer = useMemo(() => {
    if (activeSummary?.topScorer) return activeSummary.topScorer;
    const sorted = [...(activeInningsData?.batters || [])].sort(
      (a, b) => b.runs - a.runs || a.balls - b.balls
    );
    return sorted[0]
      ? { ...sorted[0], team: activeInningsData?.battingTeam }
      : null;
  }, [activeSummary, activeInningsData]);

  const bestBowler = useMemo(() => {
    if (activeSummary?.bestBowler) return activeSummary.bestBowler;
    const sorted = [...(activeInningsData?.bowlers || [])].sort(
      (a, b) => b.wickets - a.wickets || a.economy - b.economy
    );
    return sorted[0]
      ? { ...sorted[0], team: activeInningsData?.bowlingTeam }
      : null;
  }, [activeSummary, activeInningsData]);

  const biggestOver = useMemo(() => {
    if (activeSummary?.biggestOver) return activeSummary.biggestOver;
    const innOvers = (match?.recentOvers || []).filter(
      (o) => o.cycleNumber === match?.cycleNumber && o.innings === selectedInnings
    );
    return [...innOvers].sort((a, b) => b.runs - a.runs || a.over - b.over)[0] || null;
  }, [activeSummary, match, selectedInnings]);

  const isSelectedInProgress =
    match &&
    !activeSummary &&
    generatingInnings !== selectedInnings &&
    (match.innings === selectedInnings || selectedInnings > (match.innings || 1));

  const narrativeText = useMemo(() => {
    if (!activeSummary) return '';
    if (activeSummary.summary && activeSummary.summary.trim().length > 0) {
      return activeSummary.summary;
    }
    return (activeSummary.highlights || []).join(' ');
  }, [activeSummary]);

  return (
    <div className="min-h-screen bg-[#F1F5FF] text-[#111D48] flex flex-col overflow-x-hidden">
      <Navbar wsStatus={wsStatus} replayedCount={replayedCount} />

      <main
        id="main-content"
        className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-5 py-5 pb-24 md:pb-10 space-y-5"
      >
        {/* 1. COMPACT MAGAZINE BANNER WITH INNINGS TABS */}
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
          <div className="relative z-10 px-5 py-5 sm:px-7 sm:py-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-600 text-white text-[10px] font-bold uppercase tracking-wider">
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    AI Match Report
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-bold uppercase tracking-wider">
                    Simulated match
                  </span>
                </div>
                <h1 className="font-display font-extrabold text-2xl sm:text-4xl tracking-tight text-white">
                  {match?.title || 'India vs Australia'} — Innings Summaries
                </h1>
              </div>

              <button
                type="button"
                onClick={loadData}
                aria-label="Refresh innings summaries"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/25 bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Refresh</span>
              </button>
            </div>

            {/* Innings 1 & Innings 2 Tabs */}
            <div role="tablist" aria-label="Select innings" className="flex items-center gap-2">
              {[1, 2].map((innNum) => {
                const active = selectedInnings === innNum;
                const hasSummary = cycleSummaries.some((s) => s.innings === innNum);
                return (
                  <button
                    key={innNum}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedInnings(innNum)}
                    className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                      active
                        ? 'bg-gradient-to-r from-[#FFD600] to-[#FF9800] text-[#111D48] shadow-sm'
                        : 'bg-white/10 text-slate-200 border border-white/20 hover:bg-white/20'
                    }`}
                  >
                    <span>Innings {innNum}</span>
                    {hasSummary ? (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          active ? 'bg-[#111D48]/15 text-[#111D48]' : 'bg-emerald-500/30 text-emerald-200'
                        }`}
                      >
                        Ready
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* Loading / Error / No Match Data */}
        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading innings summaries">
            <div className="h-28 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none" />
            <div className="h-56 rounded-[16px] bg-white border border-[#DCE4F2] animate-pulse motion-reduce:animate-none" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-[16px] border border-red-200 bg-white p-10 text-center space-y-3 shadow-surface"
          >
            <AlertCircle className="w-9 h-9 text-[#EF233C] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#111D48]">Unable to load match data</h2>
            <p className="text-xs text-[#475569] max-w-md mx-auto">{error}</p>
            <button
              type="button"
              onClick={loadData}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#007BFF] hover:bg-blue-700 text-white text-xs font-bold transition"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : !match ? (
          <div className="rounded-[16px] border border-[#DCE4F2] bg-white p-10 text-center space-y-3 shadow-surface">
            <MediaImage
              src="/images/illustrations/unavailable-match.svg"
              alt="No match data"
              width={120}
              height={96}
              className="w-28 h-22 mx-auto rounded-xl border border-[#DCE4F2]"
            />
            <h2 className="font-display text-xl font-bold text-[#111D48]">No match data available</h2>
            <p className="text-xs text-[#475569]">Check back once the simulated match starts.</p>
          </div>
        ) : (
          <>
            {/* 2. INNINGS SCORE, OVERS AND RUN RATE */}
            <section
              aria-label="Innings score overview"
              className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5">
                <TeamFlag
                  teamName={
                    activeSummary?.battingTeam ||
                    activeInningsData?.battingTeam ||
                    (selectedInnings === 1 ? 'India' : 'Australia')
                  }
                  size="lg"
                />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Innings {selectedInnings} ·{' '}
                    {activeSummary?.battingTeam ||
                      activeInningsData?.battingTeam ||
                      (selectedInnings === 1 ? 'India' : 'Australia')}
                  </div>
                  {activeSummary || activeInningsData ? (
                    <div className="flex items-baseline gap-2.5 flex-wrap">
                      <span className="font-display font-extrabold text-3xl sm:text-4xl tabular-nums text-[#111D48]">
                        {activeSummary?.runs ?? activeInningsData?.runs ?? 0}/
                        {activeSummary?.wickets ?? activeInningsData?.wickets ?? 0}
                      </span>
                      <span className="font-display font-bold text-base sm:text-lg tabular-nums text-[#64748B]">
                        ({activeSummary?.overs ?? activeInningsData?.overs ?? '0.0'} ov)
                      </span>
                    </div>
                  ) : (
                    <div className="text-sm font-bold text-[#64748B]">Yet to bat</div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-[#DCE4F2] bg-[#F8FAFF] px-4 py-2 text-center tabular-nums">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    Run Rate
                  </div>
                  <div className="font-display font-extrabold text-lg text-[#007BFF]">
                    {Number(activeSummary?.runRate ?? activeInningsData?.runRate ?? 0).toFixed(2)}
                  </div>
                </div>
                <Link
                  to={`/matches/${matchId}?tab=scorecard`}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#DCE4F2] bg-[#F8FAFF] hover:border-[#007BFF] text-xs font-bold text-[#111D48] transition"
                >
                  Scorecard
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </section>

            {/* Generating / In-Progress / Ready / Fallback States */}
            {generatingInnings === selectedInnings ? (
              <section
                aria-busy="true"
                className="rounded-[16px] border border-purple-200 bg-white shadow-surface p-8 text-center space-y-3"
              >
                <Sparkles className="w-8 h-8 text-purple-600 mx-auto animate-pulse motion-reduce:animate-none" />
                <h2 className="font-display font-bold text-lg text-[#111D48]">
                  Generating Innings {selectedInnings} Summary…
                </h2>
                <p className="text-xs text-[#475569]">
                  Compiling verified ball-by-ball statistics and key turning points.
                </p>
              </section>
            ) : isSelectedInProgress ? (
              <section className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-8 text-center space-y-3">
                <Clock className="w-8 h-8 text-[#007BFF] mx-auto" aria-hidden="true" />
                <h2 className="font-display font-bold text-lg text-[#111D48]">
                  Innings {selectedInnings}{' '}
                  {match.innings === selectedInnings ? 'is in progress' : 'has not started yet'}
                </h2>
                <p className="text-xs sm:text-sm text-[#475569] max-w-md mx-auto">
                  The AI innings summary and turning points are generated once the innings concludes, strictly from persisted match data.
                </p>
                <Link
                  to={`/matches/${matchId}`}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111D48] text-white text-xs font-bold"
                >
                  Watch Live Match Centre
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </section>
            ) : activeSummary ? (
              <>
                {/* 3. AI HEADLINE & 3–5 SENTENCE SUMMARY */}
                <article className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface overflow-hidden">
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    <div className="md:col-span-4 relative min-h-[160px]">
                      <MediaImage
                        src="/images/highlights/match-action.webp"
                        alt="Archival cricket match photography"
                        width={1200}
                        height={678}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="md:col-span-8 p-5 sm:p-6 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            activeSummary.generatedBy === 'ai'
                              ? 'bg-purple-100 text-purple-800 border border-purple-200'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" aria-hidden="true" />
                          {activeSummary.generatedBy === 'ai'
                            ? 'AI-generated from simulated match data'
                            : 'Factual template summary (AI unavailable)'}
                        </span>
                      </div>

                      <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#111D48] leading-snug">
                        {activeSummary.headline}
                      </h2>

                      <p className="text-sm text-[#334155] leading-relaxed">{narrativeText}</p>

                      {(activeSummary.highlights || []).length > 0 ? (
                        <ul className="pt-2 border-t border-[#DCE4F2] space-y-1.5 text-xs text-[#475569]">
                          {activeSummary.highlights.map((h, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <Zap className="w-3.5 h-3.5 text-[#FFB800] shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{h}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                </article>

                {/* 5. TOP SCORER, BEST BOWLER & BIGGEST OVER CARDS */}
                <section
                  aria-label="Innings standout performers"
                  className="grid grid-cols-1 md:grid-cols-3 gap-4"
                >
                  <div className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-4 flex items-center gap-3.5">
                    {topScorer ? (
                      <>
                        <PlayerPortrait name={topScorer.name} team={topScorer.team} size="lg" />
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                            Top Scorer
                          </span>
                          <p className="font-display font-bold text-base text-[#111D48] truncate">
                            {topScorer.name}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-[#475569]">
                            <strong className="text-[#111D48]">{topScorer.runs}</strong> ({topScorer.balls}b) ·{' '}
                            {topScorer.fours}×4 {topScorer.sixes}×6
                          </p>
                        </div>
                      </>
                    ) : (
                      <span className="text-xs text-[#64748B]">Top scorer unavailable</span>
                    )}
                  </div>

                  <div className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-4 flex items-center gap-3.5">
                    {bestBowler ? (
                      <>
                        <PlayerPortrait name={bestBowler.name} team={bestBowler.team} size="lg" />
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-red-700 block">
                            Best Bowler
                          </span>
                          <p className="font-display font-bold text-base text-[#111D48] truncate">
                            {bestBowler.name}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-[#475569]">
                            <strong className="text-[#111D48]">
                              {bestBowler.wickets}/{bestBowler.runsConceded}
                            </strong>{' '}
                            ({bestBowler.overs} ov) · Econ {Number(bestBowler.economy || 0).toFixed(2)}
                          </p>
                        </div>
                      </>
                    ) : (
                      <span className="text-xs text-[#64748B]">Best bowler unavailable</span>
                    )}
                  </div>

                  <div className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-4 flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                      <Flame className="w-6 h-6 text-[#FFB800]" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block">
                        Biggest Over
                      </span>
                      {biggestOver ? (
                        <>
                          <p className="font-display font-bold text-base text-[#111D48]">
                            Over {biggestOver.over} · {biggestOver.runs} runs
                          </p>
                          <p className="text-xs text-[#475569] truncate">
                            Bowled by {biggestOver.bowler}
                          </p>
                        </>
                      ) : (
                        <p className="text-xs text-[#64748B]">No completed overs recorded</p>
                      )}
                    </div>
                  </div>
                </section>

                {/* 4. TURNING POINTS LINKED TO OVER & BALL */}
                <section
                  aria-label="Turning points"
                  className="rounded-[16px] border border-[#DCE4F2] bg-white shadow-surface p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-base text-[#111D48] flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-[#FFB800]" aria-hidden="true" />
                      Key Turning Points
                    </h2>
                    <Link
                      to={`/matches/${matchId}?tab=commentary`}
                      className="text-xs font-bold text-[#007BFF] hover:underline"
                    >
                      Open ball-by-ball →
                    </Link>
                  </div>

                  {(activeSummary.turningPoints || []).length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      No wicket or six turning points recorded in this innings.
                    </p>
                  ) : (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {activeSummary.turningPoints.map((tp, idx) => (
                        <li key={`${tp.seq || idx}`}>
                          <Link
                            to={`/matches/${matchId}?tab=commentary`}
                            className="min-h-[44px] rounded-xl border border-[#DCE4F2] bg-[#F8FAFF] hover:border-[#007BFF] p-3 flex items-center justify-between gap-3 transition"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="px-2 py-1 rounded-lg bg-[#111D48] text-white font-mono text-[11px] font-bold tabular-nums shrink-0">
                                {tp.overLabel || `${tp.over}.${tp.ball}`}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#111D48] truncate">{tp.title}</p>
                                <p className="text-[11px] text-[#64748B] tabular-nums">
                                  Score: {tp.scoreAfter}
                                </p>
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#007BFF] shrink-0" aria-hidden="true" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            ) : null}

            {/* 6. GROUNDING NOTE */}
            <footer className="rounded-xl border border-[#DCE4F2] bg-white px-4 py-3 text-xs text-[#475569] flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#007BFF] shrink-0" aria-hidden="true" />
              <span>
                <strong>AI-generated from simulated match data.</strong> All runs, wickets, overs, and strike rates are computed deterministically on the server from persisted ball-by-ball records.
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
