import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Lock, Sparkles, Trophy } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const BUCKETS = [
  { value: '0-5', label: '0–5', hint: 'Tight' },
  { value: '6-10', label: '6–10', hint: 'Steady' },
  { value: '11+', label: '11+', hint: 'Big over' }
];

export function PredictionPanel({ matchId, match, myPredictions = [], onPredictionSaved, bare = false }) {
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
      className={bare ? 'p-4' : 'rounded-xl border border-slate-200 bg-white shadow-card p-4'}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-brand-500" aria-hidden="true" />
            Predict Over Runs
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Exact: <strong className="text-brand-700">+10 pts</strong> • Adjacent:{' '}
            <strong className="text-boundary-600">+3 pts</strong>
          </p>
        </div>
        <span className="px-2 py-1 rounded-md bg-slate-100 border border-slate-200 font-mono text-xs text-slate-800 font-semibold tabular-nums">
          Inn {window.innings} • Ov {targetOver}
        </span>
      </div>

      {!user ? (
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 flex items-center justify-between gap-3">
          <span>Log in to predict upcoming overs and earn leaderboard points.</span>
          <Link
            to="/login"
            className="shrink-0 px-3 py-1.5 rounded-md bg-brand-500 text-white font-semibold hover:bg-brand-600 transition"
          >
            Log in
          </Link>
        </div>
      ) : allOversStarted ? (
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-500 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
          All overs in this innings have started. Next window opens at innings break.
        </div>
      ) : existingForOpenOver ? (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-brand-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-brand-500 shrink-0" aria-hidden="true" />
          <span>
            You predicted <strong className="font-mono">{existingForOpenOver.bucket}</strong> for
            Innings {window.innings}, Over {targetOver}. Scores automatically at over end.
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {BUCKETS.map((b) => (
            <button
              key={b.value}
              type="button"
              disabled={submitting}
              onClick={() => handlePredict(b.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 hover:border-brand-500 hover:bg-emerald-50 px-2 py-3 text-center transition disabled:opacity-50"
            >
              <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                {b.label} <span className="text-[11px] font-normal text-slate-500">runs</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">{b.hint}</div>
            </button>
          ))}
        </div>
      )}

      {feedback ? (
        <p
          role="status"
          className={`mt-2.5 text-xs font-semibold ${
            feedback.type === 'success' ? 'text-brand-700' : 'text-wicket-600'
          }`}
        >
          {feedback.text}
        </p>
      ) : null}

      {user && myPredictions.length > 0 ? (
        <div className="mt-4 pt-3 border-t border-slate-200">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
            Your Recent Picks
          </h3>
          <ul className="divide-y divide-slate-100 max-h-40 overflow-y-auto scrollbar-thin">
            {myPredictions.slice(0, 6).map((p) => (
              <li key={p.id} className="flex items-center justify-between text-xs py-1.5">
                <span className="text-slate-700 font-mono tabular-nums">
                  Inn {p.innings} Ov {p.over} → <strong className="text-slate-900">{p.bucket}</strong>
                </span>
                {p.status === 'scored' ? (
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      p.pointsAwarded === 10
                        ? 'text-brand-600'
                        : p.pointsAwarded === 3
                        ? 'text-boundary-600'
                        : 'text-slate-400'
                    }`}
                  >
                    +{p.pointsAwarded} ({p.actualRuns}r)
                  </span>
                ) : p.status === 'void' ? (
                  <span className="text-[10px] text-slate-500 font-medium">
                    Void (incomplete over)
                  </span>
                ) : (
                  <span className="text-[10px] text-amber-700 font-semibold inline-flex items-center gap-1">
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
