import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';

export const OverRunChart = React.memo(function OverRunChart({ overs = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const chart = useMemo(() => {
    const recent = [...overs].slice(-12);
    const maxRuns = Math.max(12, Math.ceil(Math.max(0, ...recent.map((o) => o.runs || 0)) / 4) * 4);
    const ticks = [0, Math.round(maxRuns / 2), maxRuns];
    return { recent, maxRuns, ticks };
  }, [overs]);

  const active = hoveredIdx !== null ? chart.recent[hoveredIdx] : null;

  return (
    <section
      aria-label="Over-by-over run chart"
      className="rounded-xl border border-arena-700 bg-arena-850 p-4 shadow-surface"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 className="text-xs font-display font-bold uppercase tracking-wider text-ivory flex items-center gap-1.5">
          <BarChart3 className="w-4 h-4 text-brand" aria-hidden="true" />
          Over-by-Over Runs
        </h2>
        <span className="text-[11px] font-mono text-slate-500">
          {active
            ? `Inn ${active.innings} Ov ${active.over}: ${active.runs}r, ${active.wickets}w (${active.bowler})`
            : `${chart.recent.length} completed ${chart.recent.length === 1 ? 'over' : 'overs'}`}
        </span>
      </div>

      {chart.recent.length === 0 ? (
        <p className="text-xs text-slate-400 py-10 text-center border border-dashed border-arena-700 rounded-lg">
          No completed overs yet in this cycle.
        </p>
      ) : (
        <div className="relative flex gap-2">
          {/* Y-axis labels */}
          <div className="flex flex-col justify-between text-[10px] font-mono tabular-nums text-slate-500 h-44 pb-6 pt-2 text-right w-6 shrink-0">
            <span>{chart.ticks[2]}</span>
            <span>{chart.ticks[1]}</span>
            <span>{chart.ticks[0]}</span>
          </div>

          {/* Chart plot */}
          <div className="flex-1 min-w-0 relative">
            {/* Horizontal gridlines */}
            <div className="absolute inset-x-0 top-2 bottom-6 flex flex-col justify-between pointer-events-none">
              <div className="border-t border-dashed border-arena-700/70" />
              <div className="border-t border-dashed border-arena-700/50" />
              <div className="border-t border-arena-700" />
            </div>

            <div
              className="relative flex items-end gap-1.5 sm:gap-2.5 h-44 pt-2 pb-6"
              role="img"
              aria-label="Interactive bar chart of runs scored per completed over"
            >
              {chart.recent.map((o, idx) => {
                const pct = Math.max(6, Math.round(((o.runs || 0) / chart.maxRuns) * 100));
                const hasWicket = (o.wickets || 0) > 0;
                const hasBoundary = (o.ballOutcomes || []).some((x) => x === '4' || x === '6');
                const isSelected = hoveredIdx === idx;
                const barClass = hasWicket
                  ? 'bg-gradient-to-t from-wicket-600 to-wicket'
                  : o.runs >= 11
                  ? 'bg-gradient-to-t from-gold-600 to-gold'
                  : hasBoundary
                  ? 'bg-gradient-to-t from-boundary-600 to-boundary'
                  : 'bg-gradient-to-t from-brand-700 to-brand';

                return (
                  <button
                    key={`${o.innings}-${o.over}`}
                    type="button"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onFocus={() => setHoveredIdx(idx)}
                    onBlur={() => setHoveredIdx(null)}
                    aria-label={`Innings ${o.innings} Over ${o.over}: ${o.runs} runs, ${o.wickets} wickets`}
                    className="group flex-1 min-w-0 h-full flex flex-col items-center justify-end relative focus:outline-none"
                  >
                    {/* Wicket marker dot */}
                    {hasWicket ? (
                      <span
                        className="w-2 h-2 rounded-full bg-wicket ring-2 ring-arena-850 mb-0.5 shrink-0"
                        title={`${o.wickets} wicket(s)`}
                      />
                    ) : null}

                    {/* Value label */}
                    <span
                      className={`text-[10px] font-mono tabular-nums font-bold mb-0.5 transition-colors ${
                        isSelected ? 'text-ivory' : 'text-slate-400'
                      }`}
                    >
                      {o.runs}
                    </span>

                    {/* Bar */}
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className={`w-full max-w-[30px] rounded-t-md transition-all duration-300 ${barClass} ${
                          isSelected ? 'ring-2 ring-ivory/60 brightness-110' : 'opacity-90'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>

                    {/* X-axis label */}
                    <span className="absolute -bottom-5 text-[10px] font-mono tabular-nums text-slate-400">
                      {o.innings}.{o.over}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="mt-3 pt-2.5 border-t border-arena-700/60 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-brand" aria-hidden="true" />
          Steady (0–10)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-boundary" aria-hidden="true" />
          Boundary over
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-gold" aria-hidden="true" />
          Big over (11+)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-wicket" aria-hidden="true" />
          Wicket over
        </span>
      </div>
    </section>
  );
});
