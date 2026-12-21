import React, { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';

/**
 * Lightweight SVG over-by-over run chart computed strictly from persisted OverSummary docs.
 */
export const OverRunChart = React.memo(function OverRunChart({ overs = [] }) {
  const chartData = useMemo(() => {
    const recent = [...overs].slice(-10);
    const maxRuns = Math.max(12, ...recent.map((o) => o.runs || 0));
    return { recent, maxRuns };
  }, [overs]);

  return (
    <section
      aria-label="Over-by-over run chart"
      className="rounded-2xl border border-pitch-800 bg-pitch-900 p-4"
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
          <BarChart3 className="w-3.5 h-3.5 text-turf-500" aria-hidden="true" />
          Over-by-Over Runs
        </h2>
        <span className="text-[10px] text-slate-400">
          {chartData.recent.length} {chartData.recent.length === 1 ? 'over' : 'overs'}
        </span>
      </div>

      {chartData.recent.length === 0 ? (
        <p className="text-xs text-slate-500 py-5 text-center">
          No completed overs yet in this cycle.
        </p>
      ) : (
        <div className="flex items-end gap-1.5 h-32 pt-4 pb-1" role="img" aria-label="Bar chart of runs scored per completed over">
          {chartData.recent.map((o) => {
            const pct = Math.max(8, Math.round(((o.runs || 0) / chartData.maxRuns) * 100));
            const hasWicket = (o.wickets || 0) > 0;
            return (
              <div
                key={`${o.innings}-${o.over}`}
                className="flex-1 min-w-0 flex flex-col items-center gap-1 h-full justify-end"
                title={`Inn ${o.innings} Over ${o.over}: ${o.runs} runs, ${o.wickets} wicket(s)`}
              >
                <span className="text-[10px] font-mono tabular-nums text-slate-300">
                  {o.runs}
                </span>
                <div className="w-full flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-md transition-all ${
                      hasWicket
                        ? 'bg-wicket-500/85'
                        : o.runs >= 11
                        ? 'bg-boundary-500'
                        : 'bg-turf-500'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[9px] font-mono tabular-nums text-slate-400 truncate w-full text-center">
                  {o.innings}.{o.over}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-2 pt-2 border-t border-pitch-800 flex items-center justify-between gap-2 text-[10px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-sm bg-turf-500" aria-hidden="true" />
          0–10r
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-sm bg-boundary-500" aria-hidden="true" />
          11+r
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-sm bg-wicket-500" aria-hidden="true" />
          Wicket
        </span>
      </div>
    </section>
  );
});
