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
    <div className="min-h-screen bg-pitch-950 flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-6 py-8 space-y-6">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-50 flex items-center gap-2">
              <Shield className="w-5 h-5 text-amber-400" aria-hidden="true" />
              Admin Simulator Console
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Server-verified admin-only controls for <code className="text-slate-200">POST /api/matches/demo/simulate</code>.
            </p>
          </div>
          <Link
            to="/matches/demo"
            className="px-3 py-1.5 rounded-xl border border-pitch-700 bg-pitch-900 text-xs font-semibold text-slate-200 hover:border-turf-500"
          >
            Back to Live Match
          </Link>
        </div>

        {authLoading ? (
          <div className="h-40 rounded-2xl bg-pitch-900 border border-pitch-800 animate-pulse" />
        ) : !user || !isAdmin ? (
          <div
            role="alert"
            className="rounded-2xl border border-wicket-500/40 bg-wicket-500/10 p-8 text-center"
          >
            <ShieldAlert className="w-8 h-8 text-wicket-500 mx-auto mb-2" aria-hidden="true" />
            <h2 className="text-base font-bold text-white">Admin access required</h2>
            <p className="text-xs text-slate-300 mt-1">
              {user
                ? `You are signed in as "${user.role}". Only admin accounts can control the simulator.`
                : 'Sign in with an admin account to access simulation controls.'}
            </p>
            {!user ? (
              <Link
                to="/login"
                className="inline-block mt-4 px-4 py-2 rounded-xl bg-turf-500 text-pitch-950 text-xs font-bold hover:bg-turf-400"
              >
                Log in
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            {match ? <ScoreHeader match={match} lastSeq={match.lastSeq} /> : null}

            <section className="rounded-2xl border border-pitch-800 bg-pitch-900 p-5 space-y-5">
              <div>
                <h2 className="text-sm font-bold text-slate-100 mb-3">Simulation Loop & Stepping</h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'ball', count: 1 }, '+1 Delivery')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-turf-500 text-pitch-950 text-xs font-bold hover:bg-turf-400 disabled:opacity-50"
                  >
                    <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                    +1 Delivery
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'ball', count: 6 }, '+6 Deliveries')}
                    className="px-3.5 py-2 rounded-xl bg-pitch-800 border border-pitch-700 text-xs font-semibold text-slate-100 hover:border-turf-500 disabled:opacity-50"
                  >
                    +6 Deliveries
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'start' }, 'Start Loop')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-turf-500/15 border border-turf-500/40 text-xs font-semibold text-turf-400 disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    Start Loop
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'pause' }, 'Pause Loop')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-pitch-800 border border-pitch-700 text-xs font-semibold text-slate-200 disabled:opacity-50"
                  >
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    Pause Loop
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'reset' }, 'Reset Match Cycle')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-wicket-500/15 border border-wicket-500/40 text-xs font-semibold text-wicket-400 disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset Cycle
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-pitch-800">
                <h2 className="text-sm font-bold text-slate-100 mb-3">
                  Inject Deterministic Outcome (QA Testing)
                </h2>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Dot', delivery: { runsOffBat: 0, extrasType: 'none' } },
                    { label: 'Four (4)', delivery: { runsOffBat: 4, extrasType: 'none' } },
                    { label: 'Six (6)', delivery: { runsOffBat: 6, extrasType: 'none' } },
                    {
                      label: 'Wicket (W)',
                      delivery: { runsOffBat: 0, extrasType: 'none', isWicket: true, wicketType: 'bowled' }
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
                      className="px-3 py-1.5 rounded-lg border border-pitch-700 bg-pitch-950 text-xs font-mono text-slate-200 hover:border-boundary-500 disabled:opacity-50"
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
