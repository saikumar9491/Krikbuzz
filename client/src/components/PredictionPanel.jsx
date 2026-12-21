import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Lock, Sparkles, Trophy } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const BUCKETS = [
  { value: '0-5', label: '0–5 runs', hint: 'Tight over' },
  { value: '6-10', label: '6–10 runs', hint: 'Steady over' },
  { value: '11+', label: '11+ runs', hint: 'Big over' }
];

export function PredictionPanel({ matchId, match, myPredictions = [], onPredictionSaved }) {
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const window = match?.predictionWindow || {
    cycleNumber: match?.cycleNumber || 1,
    innings: match?.innings || 1,
    openOver: (match?.startedOver || 0) + 1,
    oversPerInnings: match?.oversPerInnings || 20
  };

  const targetOver = Math.min(window.openOver, window.oversPerInnings);
  const allOversStarted = window.openOver > window.oversPerInnings;

  const existingForOpenOver = myPredictions.find(
    (p) =>
      p.cycleNumber === window.cycleNumber &&
      p.innings === window.innings &&
      p.over === targetOver
  );

  async function handlePredict(bucket) {
    if (!user || submitting || existingForOpenOver || allOversStarted) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api.submitPrediction(matchId, {
        innings: window.innings,
        over: targetOver,
        bucket
      });
      setFeedback({ type: 'success', text: `Locked in "${bucket}" for over ${targetOver}!` });
      onPredictionSaved?.(res.prediction);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not submit prediction' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="Over runs predictions"
      className="rounded-2xl border border-pitch-800 bg-pitch-900 p-4"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-boundary-400" aria-hidden="true" />
            Predict Over Runs
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Exact bucket: <strong className="text-turf-400">+10 pts</strong> • Adjacent:{' '}
            <strong className="text-sky-300">+3 pts</strong>
          </p>
        </div>
        <span className="px-2 py-1 rounded-lg bg-pitch-950 border border-pitch-800 font-mono text-xs text-slate-200 tabular-nums">
          Inn {window.innings} • Ov {targetOver}
        </span>
      </div>

      {!user ? (
        <div className="rounded-xl bg-pitch-950/70 border border-pitch-800 p-3 text-xs text-slate-300 flex items-center justify-between gap-2">
          <span>Sign in to predict upcoming overs and climb the leaderboard.</span>
          <Link
            to="/login"
            className="shrink-0 px-3 py-1.5 rounded-lg bg-turf-500 text-pitch-950 font-semibold hover:bg-turf-400 transition"
          >
            Log in
          </Link>
        </div>
      ) : allOversStarted ? (
        <div className="rounded-xl bg-pitch-950/70 border border-pitch-800 p-3 text-xs text-slate-400 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
          All overs in this innings have started. Next window opens at the innings break.
        </div>
      ) : existingForOpenOver ? (
        <div className="rounded-xl bg-turf-500/10 border border-turf-500/35 p-3 text-xs text-turf-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          You predicted <strong className="font-mono text-white">{existingForOpenOver.bucket}</strong>{' '}
          for Innings {window.innings}, Over {targetOver}. Results score when the over ends.
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {BUCKETS.map((b) => (
            <button
              key={b.value}
              type="button"
              disabled={submitting}
              onClick={() => handlePredict(b.value)}
              className="rounded-xl border border-pitch-700 bg-pitch-950 hover:border-turf-400 hover:bg-turf-500/10 px-2 py-3 text-center transition disabled:opacity-50"
            >
              <div className="font-mono text-sm font-bold text-white tabular-nums">{b.label}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">{b.hint}</div>
            </button>
          ))}
        </div>
      )}

      {feedback ? (
        <p
          role="status"
          className={`mt-2.5 text-xs font-medium ${
            feedback.type === 'success' ? 'text-turf-400' : 'text-wicket-400'
          }`}
        >
          {feedback.text}
        </p>
      ) : null}

      {user && myPredictions.length > 0 ? (
        <div className="mt-3 pt-3 border-t border-pitch-800">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Your Recent Picks
          </h3>
          <ul className="space-y-1.5 max-h-36 overflow-y-auto scrollbar-thin pr-1">
            {myPredictions.slice(0, 6).map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between text-xs bg-pitch-950/60 border border-pitch-800 rounded-lg px-2.5 py-1.5"
              >
                <span className="text-slate-300 font-mono tabular-nums">
                  Inn {p.innings} Ov {p.over} → <strong className="text-white">{p.bucket}</strong>
                </span>
                {p.status === 'scored' ? (
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      p.pointsAwarded === 10
                        ? 'text-turf-400'
                        : p.pointsAwarded === 3
                        ? 'text-sky-300'
                        : 'text-slate-500'
                    }`}
                  >
                    +{p.pointsAwarded} ({p.actualRuns}r)
                  </span>
                ) : p.status === 'void' ? (
                  <span className="text-[10px] text-slate-400 font-medium">
                    Void (incomplete over)
                  </span>
                ) : (
                  <span className="text-[10px] text-amber-300 inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    Pending
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
