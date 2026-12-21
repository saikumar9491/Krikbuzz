import React, { useState } from 'react';
import { FastForward, Pause, Play, RotateCcw, Shield } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function AdminControls({ matchId, onActionDone }) {
  const { isAdmin } = useAuth();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  if (!isAdmin) return null;

  async function runAction(payload, label) {
    setBusy(true);
    setNote(null);
    try {
      await api.simulate(matchId, payload);
      setNote(`Action "${label}" succeeded.`);
      onActionDone?.();
    } catch (err) {
      setNote(err.message || 'Simulation action failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Admin simulator controls"
      className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5" aria-hidden="true" />
          Admin Controls
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction({ action: 'ball', count: 1 }, 'Next ball')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-amber-300 text-xs font-semibold text-slate-800 hover:bg-amber-100 disabled:opacity-50"
          >
            <FastForward className="w-3 h-3" aria-hidden="true" />
            +1 Ball
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction({ action: 'ball', count: 6 }, 'Next over')}
            className="px-2.5 py-1 rounded-md bg-white border border-amber-300 text-xs font-semibold text-slate-800 hover:bg-amber-100 disabled:opacity-50"
          >
            +6 Balls
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction({ action: 'start' }, 'Start loop')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-brand-500 text-white text-xs font-semibold hover:bg-brand-600 disabled:opacity-50"
          >
            <Play className="w-3 h-3" aria-hidden="true" />
            Start
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction({ action: 'pause' }, 'Pause loop')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-300 text-xs font-semibold text-slate-700 disabled:opacity-50"
          >
            <Pause className="w-3 h-3" aria-hidden="true" />
            Pause
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction({ action: 'reset' }, 'New cycle')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-wicket-50 border border-wicket-200 text-xs font-semibold text-wicket-600 disabled:opacity-50"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            Reset Cycle
          </button>
        </div>
      </div>
      {note ? <p className="text-[11px] text-amber-900 mt-1.5">{note}</p> : null}
    </section>
  );
}
