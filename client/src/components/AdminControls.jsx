import React, { useState } from 'react';
import { FastForward, Pause, Play, RotateCcw, Shield } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function AdminControls({ matchId, onActionDone }) {
  const { isAdmin } = useAuth();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  if (!isAdmin) return null;

  async function runAction(payload, label) {
    setBusy(true);
    setMsg(null);
    try {
      await api.simulate(matchId, payload);
      setMsg(`${label} executed.`);
      onActionDone?.();
    } catch (err) {
      setMsg(err.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Admin simulator controls"
      className="rounded-xl border border-gold/35 bg-gold/[0.06] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2 text-xs font-semibold text-gold-300">
        <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Admin Simulator</span>
        {msg ? <span className="text-slate-300 font-normal">• {msg}</span> : null}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => runAction({ action: 'ball', count: 1 }, '+1 ball')}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand text-arena-950 font-bold text-xs hover:bg-brand-400 disabled:opacity-50 transition"
        >
          <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
          +1 Ball
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => runAction({ action: 'ball', count: 6 }, '+6 balls')}
          className="px-2.5 py-1.5 rounded-lg bg-arena-850 border border-arena-700 text-ivory text-xs font-semibold hover:border-brand/50 disabled:opacity-50 transition"
        >
          +6 Balls
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => runAction({ action: 'start' }, 'Auto-loop started')}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-arena-850 border border-arena-700 text-brand text-xs font-semibold hover:border-brand/50 disabled:opacity-50 transition"
        >
          <Play className="w-3 h-3" aria-hidden="true" />
          Start
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => runAction({ action: 'pause' }, 'Auto-loop paused')}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-arena-850 border border-arena-700 text-slate-300 text-xs font-semibold hover:border-arena-600 disabled:opacity-50 transition"
        >
          <Pause className="w-3 h-3" aria-hidden="true" />
          Pause
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => runAction({ action: 'reset' }, 'Match reset')}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-wicket/15 border border-wicket/40 text-[#FF8591] text-xs font-semibold hover:bg-wicket/25 disabled:opacity-50 transition"
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          Reset
        </button>
      </div>
    </section>
  );
}
