import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Radio, RefreshCw, Sparkles, Trophy } from 'lucide-react';
import { api } from '../api/client.js';
import { Navbar } from '../components/Navbar.jsx';
import { getTeamBadge, outcomeBadgeStyle } from '../utils/format.js';

function parseTeams(title = '') {
  const parts = String(title).split(/\s+vs\.?\s+/i);
  if (parts.length === 2) return [parts[0].trim(), parts[1].trim()];
  return [title || 'Team A', ''];
}

export function MatchListPage() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  async function fetchMatches() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listMatches();
      setMatches(res.matches || []);
    } catch (err) {
      setError(err.message || 'Unable to load matches.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchMatches();
    const interval = setInterval(fetchMatches, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col overflow-x-hidden">
      <Navbar />

      {/* Emerald broadcast hero strip */}
      <section className="bg-brand-600 text-white border-b border-brand-700">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-7 pb-14">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-white text-[11px] font-bold uppercase tracking-wider mb-3">
            <Radio className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
            Real-Time Match Centre
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Every Ball. Under One Second.
          </h1>
          <p className="text-sm text-emerald-50/90 mt-2 max-w-2xl leading-relaxed">
            Follow live simulated T20 cricket with gap-free WebSocket replay, over predictions,
            moderated fan chat, and strictly grounded AI insights.
          </p>
        </div>
      </section>

      <main
        id="main-content"
        className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 -mt-8 pb-10 space-y-6"
      >
        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading live matches">
            <div className="h-52 rounded-xl border border-slate-200 bg-white shadow-card animate-pulse" />
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-white shadow-card p-8 text-center"
          >
            <AlertCircle className="w-8 h-8 text-wicket-500 mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-bold text-slate-900">{error}</p>
            <button
              type="button"
              onClick={fetchMatches}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-500 text-white text-xs font-bold hover:bg-brand-600 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : matches.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white shadow-card p-10 text-center text-sm text-slate-500">
            No active matches found.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {matches.map((m) => {
              const sc = m.scorecard || {};
              const [teamA, teamB] = parseTeams(m.title);
              const badgeA = getTeamBadge(teamA);
              const badgeB = teamB ? getTeamBadge(teamB) : null;
              const isBattingA = String(sc.battingTeam || '').toLowerCase() === teamA.toLowerCase();
              const isBattingB =
                teamB && String(sc.battingTeam || '').toLowerCase() === teamB.toLowerCase();
              const inn1 = m.inningsData?.find((i) => i.innings === 1);

              return (
                <Link
                  key={m.matchId}
                  to={`/matches/${encodeURIComponent(m.matchId)}`}
                  className="group rounded-xl border border-slate-200 hover:border-brand-500 bg-white shadow-card hover:shadow-md transition overflow-hidden"
                >
                  {/* Card meta bar */}
                  <div className="px-4 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-wicket-600 text-[10px] font-bold uppercase tracking-wider">
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-wicket-500 animate-pulse"
                          aria-hidden="true"
                        />
                        {m.status || 'live'}
                      </span>
                      {m.isSimulated !== false ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-brand-700 text-[10px] font-bold uppercase tracking-wider">
                          Simulated
                        </span>
                      ) : null}
                      <span className="text-xs text-slate-500">
                        {m.format || 'T20'} • Innings {m.innings} • {m.venue}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      Cycle #{m.cycleNumber || 1} • Seq #{m.lastSeq || 0}
                    </span>
                  </div>

                  {/* Card body */}
                  <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                    <div className="md:col-span-7 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-9 h-9 rounded-full inline-flex items-center justify-center font-extrabold text-[11px] tracking-wider ring-2 shrink-0 ${badgeA.bg} ${badgeA.ring}`}
                            aria-hidden="true"
                          >
                            {badgeA.code}
                          </span>
                          <span
                            className={`text-base sm:text-lg truncate ${
                              isBattingA ? 'font-extrabold text-slate-900' : 'font-semibold text-slate-600'
                            }`}
                          >
                            {teamA}
                          </span>
                          {isBattingA ? (
                            <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0" aria-label="Batting now" />
                          ) : null}
                        </div>
                        <div className="font-mono tabular-nums text-right shrink-0">
                          {isBattingA ? (
                            <>
                              <span className="text-xl sm:text-2xl font-extrabold text-slate-900">
                                {sc.runs ?? 0}/{sc.wickets ?? 0}
                              </span>
                              <span className="text-xs text-slate-500 ml-1.5">
                                ({sc.overs ?? '0.0'})
                              </span>
                            </>
                          ) : inn1 && String(inn1.battingTeam || '').toLowerCase() === teamA.toLowerCase() ? (
                            <span className="text-base font-bold text-slate-700">
                              {inn1.runs}/{inn1.wickets}{' '}
                              <span className="text-xs font-normal text-slate-500">({inn1.overs})</span>
                            </span>
                          ) : m.innings === 2 && sc.target ? (
                            <span className="text-base font-bold text-slate-700">
                              {sc.target - 1}{' '}
                              <span className="text-xs font-normal text-slate-500">(1st inn)</span>
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Yet to bat</span>
                          )}
                        </div>
                      </div>

                      {teamB && badgeB ? (
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-9 h-9 rounded-full inline-flex items-center justify-center font-extrabold text-[11px] tracking-wider ring-2 shrink-0 ${badgeB.bg} ${badgeB.ring}`}
                              aria-hidden="true"
                            >
                              {badgeB.code}
                            </span>
                            <span
                              className={`text-base sm:text-lg truncate ${
                                isBattingB ? 'font-extrabold text-slate-900' : 'font-semibold text-slate-600'
                              }`}
                            >
                              {teamB}
                            </span>
                            {isBattingB ? (
                              <span className="w-1.5 h-1.5 rounded-full bg-brand-500 shrink-0" aria-label="Batting now" />
                            ) : null}
                          </div>
                          <div className="font-mono tabular-nums text-right shrink-0">
                            {isBattingB ? (
                              <>
                                <span className="text-xl sm:text-2xl font-extrabold text-slate-900">
                                  {sc.runs ?? 0}/{sc.wickets ?? 0}
                                </span>
                                <span className="text-xs text-slate-500 ml-1.5">
                                  ({sc.overs ?? '0.0'})
                                </span>
                              </>
                            ) : inn1 && String(inn1.battingTeam || '').toLowerCase() === teamB.toLowerCase() ? (
                              <span className="text-base font-bold text-slate-700">
                                {inn1.runs}/{inn1.wickets}{' '}
                                <span className="text-xs font-normal text-slate-500">({inn1.overs})</span>
                              </span>
                            ) : m.innings === 2 && sc.target ? (
                              <span className="text-base font-bold text-slate-700">
                                {sc.target - 1}{' '}
                                <span className="text-xs font-normal text-slate-500">(1st inn)</span>
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">Yet to bat</span>
                            )}
                          </div>
                        </div>
                      ) : null}
                    </div>

                    <div className="md:col-span-5 md:border-l md:border-slate-200 md:pl-5 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
                        <span>
                          CRR <strong className="text-slate-900">{Number(sc.runRate ?? 0).toFixed(2)}</strong>
                        </span>
                        {sc.target ? (
                          <span className="text-brand-700 font-semibold">
                            Target {sc.target} • Need {Math.max(0, sc.target - (sc.runs ?? 0))}
                          </span>
                        ) : null}
                      </div>

                      {sc.striker || sc.currentBowler ? (
                        <p className="text-xs text-slate-600 truncate">
                          {sc.striker ? <><strong className="text-slate-800">{sc.striker}</strong>*</> : null}
                          {sc.striker && sc.currentBowler ? ' • ' : null}
                          {sc.currentBowler ? <>Bowl: <strong className="text-slate-800">{sc.currentBowler}</strong></> : null}
                        </p>
                      ) : null}

                      {(sc.thisOver || []).length > 0 ? (
                        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-0.5">
                            This Over
                          </span>
                          {sc.thisOver.map((o, idx) => (
                            <span
                              key={`${idx}-${o}`}
                              className={`min-w-[24px] h-6 px-1.5 inline-flex items-center justify-center rounded border font-mono text-[10px] tabular-nums ${outcomeBadgeStyle(
                                o
                              )}`}
                            >
                              {o}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  {/* Card footer */}
                  <div className="px-4 sm:px-6 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500 truncate">
                      {m.lastResult ? `Previous result: ${m.lastResult}` : 'Live ball-by-ball commentary & predictions'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 group-hover:text-brand-700 shrink-0">
                      Open Match Centre
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          {[
            {
              icon: Radio,
              title: 'Sub-Second WebSockets',
              desc: 'Ordered replay from your last sequence number so disconnects never lose a ball.'
            },
            {
              icon: Trophy,
              title: 'Over Predictions',
              desc: 'Call 0-5, 6-10, or 11+ before each over starts. +10 exact, +3 adjacent.'
            },
            {
              icon: Sparkles,
              title: 'Grounded AI Analyst',
              desc: 'Ask the match anything from verified database stats with zero invented numbers.'
            }
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-xl border border-slate-200 bg-white shadow-card p-5"
              >
                <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-3">
                  <Icon className="w-4 h-4 text-brand-600" aria-hidden="true" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">{f.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
