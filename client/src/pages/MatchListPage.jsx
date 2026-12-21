import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Radio, RefreshCw, Sparkles, Trophy } from 'lucide-react';
import { api } from '../api/client.js';
import { Navbar } from '../components/Navbar.jsx';
import { outcomeBadgeStyle } from '../utils/format.js';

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
    <div className="min-h-screen bg-pitch-950 flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-6 sm:py-10">
        <section className="mb-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-turf-500/15 border border-turf-500/35 text-turf-400 text-[11px] font-semibold uppercase tracking-wider mb-3">
            <Radio className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
            Real-Time Match Centre
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-50 tracking-tight">
            Every Ball. Under One Second.
          </h1>
          <p className="text-sm text-slate-400 mt-2 max-w-2xl">
            Follow live simulated T20 cricket with gap-free WebSocket replay, over predictions,
            moderated fan chat, and strictly grounded AI insights.
          </p>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-48 rounded-2xl border border-pitch-800 bg-pitch-900 animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-2xl border border-wicket-500/40 bg-wicket-500/10 p-8 text-center"
          >
            <AlertCircle className="w-8 h-8 text-wicket-500 mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-100">{error}</p>
            <button
              type="button"
              onClick={fetchMatches}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-turf-500 text-pitch-950 text-xs font-bold hover:bg-turf-400"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : matches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-pitch-700 bg-pitch-900/60 p-10 text-center text-sm text-slate-400">
            No active matches found.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {matches.map((m) => {
              const sc = m.scorecard || {};
              return (
                <Link
                  key={m.matchId}
                  to={`/matches/${encodeURIComponent(m.matchId)}`}
                  className="group rounded-2xl border border-pitch-800 hover:border-turf-500/50 bg-pitch-900 p-5 transition shadow-lg shadow-black/25 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-turf-500/15 border border-turf-500/35 text-turf-400 text-[10px] font-bold uppercase tracking-wider">
                          <span className="w-1.5 h-1.5 rounded-full bg-turf-500 animate-pulse" aria-hidden="true" />
                          {m.status || 'live'}
                        </span>
                        {m.isSimulated !== false ? (
                          <span className="px-2 py-0.5 rounded-md bg-boundary-500/15 border border-boundary-500/30 text-boundary-300 text-[10px] font-semibold uppercase tracking-wider">
                            Simulated
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        Cycle #{m.cycleNumber || 1} • Seq #{m.lastSeq || 0}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold text-slate-50 group-hover:text-turf-400 transition">
                      {m.title}
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {m.venue} • {m.format || 'T20'} • Innings {m.innings}
                    </p>

                    <div className="mt-4 flex items-baseline gap-3 flex-wrap">
                      <span className="text-xs font-semibold uppercase tracking-wider text-turf-400">
                        {sc.battingTeam}
                      </span>
                      <span className="text-3xl font-extrabold font-mono tabular-nums text-slate-50">
                        {sc.runs ?? 0}/{sc.wickets ?? 0}
                      </span>
                      <span className="text-sm font-mono tabular-nums text-slate-400">
                        ({sc.overs ?? '0.0'} ov) • CRR {Number(sc.runRate ?? 0).toFixed(2)}
                      </span>
                    </div>

                    {(sc.thisOver || []).length > 0 ? (
                      <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                        {sc.thisOver.map((o, idx) => (
                          <span
                            key={`${idx}-${o}`}
                            className={`min-w-[24px] h-6 px-1.5 inline-flex items-center justify-center rounded-md border font-mono text-[10px] tabular-nums ${outcomeBadgeStyle(
                              o
                            )}`}
                          >
                            {o}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="pt-3 border-t border-pitch-800 flex items-center justify-between text-xs font-semibold text-turf-400">
                    <span>Open Match Centre</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <section className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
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
              <div key={f.title} className="rounded-2xl border border-pitch-800 bg-pitch-900/70 p-4">
                <Icon className="w-5 h-5 text-turf-500 mb-2" aria-hidden="true" />
                <h3 className="text-sm font-bold text-slate-100">{f.title}</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
