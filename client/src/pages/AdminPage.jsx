import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FastForward, Pause, Play, RotateCcw, Shield, ShieldAlert } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Navbar } from '../components/Navbar.jsx';
import { ScoreHeader } from '../components/ScoreHeader.jsx';

export function AdminPage() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const { notify } = useToast();
  const [match, setMatch] = useState(null);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    try {
      const res = await api.getMatch('demo');
      setMatch(res.match);
    } catch {
      // handled cleanly
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function run(payload, label) {
    setBusy(true);
    try {
      await api.simulate('demo', payload);
      notify(`${label} executed on match "demo".`, 'success');
      await refresh();
    } catch (err) {
      notify(err.message || 'Admin action failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface-canvas flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
              <Shield className="w-5 h-5 text-amber-600" aria-hidden="true" />
              Admin Simulator Console
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Server-verified admin-only controls for{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-800 font-mono">
                POST /api/matches/demo/simulate
              </code>
              .
            </p>
          </div>
          <Link
            to="/matches/demo"
            className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-brand-500 hover:text-brand-700 shadow-card transition"
          >
            Back to Live Match
          </Link>
        </div>

        {authLoading ? (
          <div className="h-40 rounded-xl bg-white border border-slate-200 shadow-card animate-pulse" />
        ) : !user || !isAdmin ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-white shadow-card p-8 text-center"
          >
            <ShieldAlert className="w-8 h-8 text-wicket-500 mx-auto mb-2" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">Admin access required</h2>
            <p className="text-xs text-slate-600 mt-1">
              {user
                ? `You are signed in as "${user.role}". Only admin accounts can control the simulator.`
                : 'Sign in with an admin account to access simulation controls.'}
            </p>
            {!user ? (
              <Link
                to="/login"
                className="inline-block mt-4 px-4 py-2 rounded-lg bg-brand-500 text-white text-xs font-bold hover:bg-brand-600"
              >
                Log in
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            {match ? <ScoreHeader match={match} lastSeq={match.lastSeq} /> : null}

            <section className="rounded-xl border border-slate-200 bg-white shadow-card p-5 space-y-5">
              <div>
                <h2 className="text-sm font-bold text-slate-900 mb-3">Simulation Loop & Stepping</h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'ball', count: 1 }, '+1 Delivery')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-500 text-white text-xs font-bold hover:bg-brand-600 disabled:opacity-50 transition"
                  >
                    <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                    +1 Delivery
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'ball', count: 6 }, '+6 Deliveries')}
                    className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-800 hover:border-brand-500 hover:bg-slate-50 disabled:opacity-50 transition"
                  >
                    +6 Deliveries
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'start' }, 'Start Loop')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-bold text-brand-700 hover:bg-emerald-100 disabled:opacity-50 transition"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    Start Loop
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'pause' }, 'Pause Loop')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-50 transition"
                  >
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    Pause Loop
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'reset' }, 'Reset Match Cycle')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-50 border border-red-200 text-xs font-bold text-wicket-600 hover:bg-red-100 disabled:opacity-50 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset Cycle
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <h2 className="text-sm font-bold text-slate-900 mb-3">
                  Inject Deterministic Outcome (QA Testing)
                </h2>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Dot', delivery: { runsOffBat: 0, extrasType: 'none' } },
                    { label: 'Four (4)', delivery: { runsOffBat: 4, extrasType: 'none' } },
                    { label: 'Six (6)', delivery: { runsOffBat: 6, extrasType: 'none' } },
                    {
                      label: 'Wicket (W)',
                      delivery: {
                        runsOffBat: 0,
                        extrasType: 'none',
                        isWicket: true,
                        wicketType: 'bowled'
                      }
                    },
                    {
                      label: 'Wide (Wd)',
                      delivery: { runsOffBat: 0, extrasType: 'wide', extrasRuns: 1 }
                    },
                    {
                      label: 'No Ball (Nb)',
                      delivery: { runsOffBat: 0, extrasType: 'noBall', extrasRuns: 1 }
                    }
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        run({ action: 'ball', count: 1, delivery: item.delivery }, item.label)
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-xs font-mono font-semibold text-slate-800 hover:border-brand-500 hover:bg-white disabled:opacity-50 transition"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
