import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FastForward, Pause, Play, RotateCcw, Shield, ShieldAlert } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Navbar } from '../components/Navbar.jsx';
import { Footer } from '../components/Footer.jsx';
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
    <div className="min-h-screen bg-arena-950 text-ivory flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="font-display text-2xl font-bold text-ivory flex items-center gap-2">
              <Shield className="w-5 h-5 text-gold" aria-hidden="true" />
              Admin Simulator Console
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Server-enforced admin controls for{' '}
              <code className="px-1.5 py-0.5 rounded bg-arena-800 border border-arena-700 text-brand-400 font-mono">
                POST /api/matches/demo/simulate
              </code>
              .
            </p>
          </div>
          <Link
            to="/matches/demo"
            className="px-4 py-2 rounded-xl border border-arena-700 bg-arena-850 text-xs font-semibold text-ivory hover:border-brand transition"
          >
            Back to Live Match
          </Link>
        </div>

        {authLoading ? (
          <div className="h-44 rounded-2xl bg-arena-850 border border-arena-700 animate-pulse" />
        ) : !user || !isAdmin ? (
          <div
            role="alert"
            className="rounded-2xl border border-wicket/40 bg-arena-850 p-10 text-center space-y-3"
          >
            <ShieldAlert className="w-9 h-9 text-wicket mx-auto" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-ivory">Admin access required</h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {user
                ? `You are signed in as "${user.role}". Only admin accounts can control the simulator.`
                : 'Sign in with an admin account to access simulation controls.'}
            </p>
            {!user ? (
              <Link
                to="/login"
                className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-brand text-arena-950 text-xs font-bold hover:bg-brand-400"
              >
                Log in
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            {match ? <ScoreHeader match={match} lastSeq={match.lastSeq} /> : null}

            <section className="rounded-2xl border border-arena-700 bg-arena-850 p-6 space-y-5 shadow-surface">
              <div>
                <h2 className="font-display text-sm font-bold text-ivory mb-3">
                  Simulation Loop &amp; Stepping
                </h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'ball', count: 1 }, '+1 Delivery')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand text-arena-950 text-xs font-bold hover:bg-brand-400 disabled:opacity-50 transition"
                  >
                    <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                    +1 Delivery
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'ball', count: 6 }, '+6 Deliveries')}
                    className="px-4 py-2 rounded-xl bg-arena-800 border border-arena-700 text-xs font-semibold text-ivory hover:border-brand/50 disabled:opacity-50 transition"
                  >
                    +6 Deliveries
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'start' }, 'Start Loop')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand/12 border border-brand/35 text-xs font-bold text-brand-400 hover:bg-brand/20 disabled:opacity-50 transition"
                  >
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    Start Loop
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'pause' }, 'Pause Loop')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-arena-800 border border-arena-700 text-xs font-semibold text-slate-300 hover:text-ivory disabled:opacity-50 transition"
                  >
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    Pause Loop
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'reset' }, 'Reset Match Cycle')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-wicket/15 border border-wicket/40 text-xs font-bold text-[#FF8591] hover:bg-wicket/25 disabled:opacity-50 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset Cycle
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-arena-700">
                <h2 className="font-display text-sm font-bold text-ivory mb-3">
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
                      className="px-3.5 py-2 rounded-xl border border-arena-700 bg-arena-950 text-xs font-mono font-semibold text-slate-200 hover:border-boundary hover:text-boundary-300 disabled:opacity-50 transition"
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
      <Footer />
    </div>
  );
}
