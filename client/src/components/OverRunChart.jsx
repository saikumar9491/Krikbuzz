import React, { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';

export const OverRunChart = React.memo(function OverRunChart({ overs = [] }) {
  const chartData = useMemo(() => {
    const recent = [...overs].slice(-10);
    const maxRuns = Math.max(12, ...recent.map((o) => o.runs || 0));
    return { recent, maxRuns };
  }, [overs]);

  return (
    <section
      aria-label="Over-by-over run chart"
      className="rounded-xl border border-slate-200 bg-white shadow-card p-4"
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
          <BarChart3 className="w-4 h-4 text-brand-500" aria-hidden="true" />
          Over-by-Over Runs
        </h2>
        <span className="text-[11px] text-slate-500">
          {chartData.recent.length} {chartData.recent.length === 1 ? 'over' : 'overs'}
        </span>
      </div>

      {chartData.recent.length === 0 ? (
        <p className="text-xs text-slate-400 py-8 text-center">
          No completed overs yet in this cycle.
        </p>
      ) : (
        <div
          className="flex items-end gap-2 h-40 pt-4 pb-1 border-b border-slate-200"
          role="img"
          aria-label="Bar chart of runs scored per completed over"
        >
          {chartData.recent.map((o) => {
            const pct = Math.max(8, Math.round(((o.runs || 0) / chartData.maxRuns) * 100));
            const hasWicket = (o.wickets || 0) > 0;
            return (
              <div
                key={`${o.innings}-${o.over}`}
                className="flex-1 min-w-0 flex flex-col items-center gap-1 h-full justify-end"
                title={`Inn ${o.innings} Over ${o.over}: ${o.runs} runs, ${o.wickets} wicket(s)`}
              >
                <span className="text-[10px] font-mono tabular-nums font-bold text-slate-700">
                  {o.runs}
                </span>
                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    className={`w-full max-w-[30px] rounded-t transition-all ${
                      hasWicket
                        ? 'bg-wicket-500'
                        : o.runs >= 11
                        ? 'bg-boundary-500'
                        : 'bg-brand-500'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono tabular-nums text-slate-500">
                  {o.innings}.{o.over}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-2.5 flex items-center gap-4 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-brand-500" aria-hidden="true" />
          0–10 runs
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-boundary-500" aria-hidden="true" />
          11+ runs
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-wicket-500" aria-hidden="true" />
          Wicket over
        </span>
      </div>
    </section>
  );
});
