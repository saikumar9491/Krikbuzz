import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Lock, Sparkles, Trophy } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { MediaImage } from './CricketAssets.jsx';

const BUCKETS = [
  { value: '0-5', label: '0–5', hint: 'Tight over', accent: 'border-emerald-500 bg-emerald-50 text-emerald-800' },
  { value: '6-10', label: '6–10', hint: 'Steady rate', accent: 'border-blue-500 bg-blue-50 text-blue-800' },
  { value: '11+', label: '11+', hint: 'Big over', accent: 'border-amber-500 bg-amber-50 text-amber-800' }
];

export function PredictionPanel({ matchId, match, myPredictions = [], onPredictionSaved }) {
  const { user } = useAuth();
  const [selectedBucket, setSelectedBucket] = useState(null);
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

  async function handleSubmit() {
    if (!user || !selectedBucket || submitting || existingForOpenOver || allOversStarted) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api.submitPrediction(matchId, {
        innings: window.innings,
        over: targetOver,
        bucket: selectedBucket
      });
      setFeedback({ type: 'success', text: `Locked in "${selectedBucket}" for Over ${targetOver}!` });
      setSelectedBucket(null);
      onPredictionSaved?.(res.prediction);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not submit prediction.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-label="Over predictions"
      className="rounded-xl border border-[#DCE4F2] bg-white shadow-surface overflow-hidden"
    >
      <div
        className="px-4 py-3 text-white flex items-start justify-between gap-2"
        style={{ background: 'linear-gradient(135deg, #009DFF, #0047D9)' }}
      >
        <div className="flex items-center gap-2.5">
          <MediaImage
            src="/images/trophies/cricket-trophy.webp"
            alt="Cricket World Cup Trophy"
            width={800}
            height={600}
            className="w-11 h-8 rounded-lg object-cover border border-[#FFD600]/60 shrink-0"
          />
          <div>
            <h2 className="text-sm font-display font-bold text-white flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-[#FFD600]" aria-hidden="true" />
              Predict the Next Over
            </h2>
            <p className="text-[11px] text-blue-100 mt-0.5">
              Free-to-play points •{' '}
              <span className="text-[#FFD600] font-semibold">+10 exact</span> •{' '}
              <span className="text-white font-semibold">+3 adjacent</span>
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <span className="px-2 py-0.5 rounded-md bg-white/15 border border-white/25 text-[10px] font-mono tabular-nums text-white font-semibold">
            Inn {window.innings} • Ov {targetOver}
          </span>
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${
              allOversStarted ? 'text-blue-200' : 'text-[#FFD600]'
            }`}
          >
            {allOversStarted ? (
              <>
                <Lock className="w-2.5 h-2.5" aria-hidden="true" /> Locked
              </>
            ) : (
              <>
                <span className="w-1.5 h-1.5 rounded-full bg-[#FFD600] animate-pulse" aria-hidden="true" />
                Open
              </>
            )}
          </span>
        </div>
      </div>

      <div className="p-4">

      {!user ? (
        <div className="rounded-xl border border-dashed border-arena-700 bg-arena-900/60 p-4 text-center space-y-2.5">
          <p className="text-xs text-slate-600 leading-relaxed">
            Sign in to predict runs for Over {targetOver} and climb the championship leaderboard.
          </p>
          <Link
            to="/login"
            className="inline-block px-4 py-2 rounded-lg bg-brand text-white font-bold text-xs hover:bg-brand-600 transition"
          >
            Log in to Predict
          </Link>
        </div>
      ) : allOversStarted ? (
        <div className="rounded-xl bg-arena-900/70 border border-arena-700 px-3.5 py-3 text-xs text-slate-300 flex items-center gap-2">
          <Lock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span>All overs in this innings have started. Next window opens next innings.</span>
        </div>
      ) : existingForOpenOver ? (
        <div className="rounded-xl bg-brand/10 border border-brand/35 px-3.5 py-3 text-xs text-ivory flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-brand shrink-0" aria-hidden="true" />
            <span>
              Locked in <strong className="font-mono text-brand-400">{existingForOpenOver.bucket}</strong> for Over {targetOver}
            </span>
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-brand-400 shrink-0">
            Pending
          </span>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={`Run bucket for Over ${targetOver}`}>
            {BUCKETS.map((b) => {
              const active = selectedBucket === b.value;
              return (
                <button
                  key={b.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={`Predict ${b.label} runs for over ${targetOver}`}
                  disabled={submitting}
                  onClick={() => setSelectedBucket(b.value)}
                  className={`flex flex-col items-center justify-center rounded-xl border py-3 px-2 transition active:scale-[0.98] disabled:opacity-50 ${
                    active
                      ? `${b.accent} ring-1 ring-current shadow-sm`
                      : 'border-arena-700 bg-arena-900/70 text-ivory hover:border-arena-600 hover:bg-arena-800'
                  }`}
                >
                  <span className="font-display font-bold text-lg tabular-nums leading-none">
                    {b.label}
                  </span>
                  <span className="text-[10px] opacity-80 mt-1">{b.hint}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!selectedBucket || submitting}
            onClick={handleSubmit}
            className="w-full py-2.5 rounded-xl bg-brand text-white font-display font-bold text-xs tracking-wide hover:bg-brand-600 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-accent-glow"
          >
            {submitting
              ? 'Locking prediction…'
              : selectedBucket
              ? `Submit Prediction (${selectedBucket})`
              : 'Select a run bucket'}
          </button>
        </div>
      )}

      {feedback ? (
        <p
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`mt-2.5 text-xs font-medium ${
            feedback.type === 'error' ? 'text-red-700' : 'text-emerald-700'
          }`}
        >
          {feedback.text}
        </p>
      ) : null}

      {myPredictions.length > 0 ? (
        <div className="mt-4 pt-3 border-t border-arena-700/70">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-gold" aria-hidden="true" />
            Your Recent Picks
          </p>
          <ul className="space-y-1.5 max-h-32 overflow-y-auto scrollbar-thin pr-1">
            {myPredictions.slice(0, 6).map((p) => (
              <li
                key={p._id || `${p.cycleNumber}-${p.innings}-${p.over}`}
                className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-arena-900/60 border border-arena-700/60"
              >
                <span className="font-mono text-slate-300">
                  Inn {p.innings} Ov {p.over}: <strong className="text-ivory">{p.bucket}</strong>
                </span>
                <span
                  className={`font-mono font-bold ${
                    p.status === 'scored'
                      ? p.pointsAwarded > 0
                        ? 'text-brand-400'
                        : 'text-slate-500'
                      : p.status === 'void'
                      ? 'text-slate-400'
                      : 'text-gold-300'
                  }`}
                >
                  {p.status === 'scored'
                    ? `+${p.pointsAwarded} pts`
                    : p.status === 'void'
                    ? 'Void'
                    : 'Pending'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      </div>
    </section>
  );
}
