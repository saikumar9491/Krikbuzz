import React from 'react';
import { Sparkles } from 'lucide-react';

export function ScorecardPanel({ match }) {
  const inningsList = match?.inningsData || [];
  const summaries = match?.inningsSummaries || [];

  if (inningsList.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
        No scorecard data yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {inningsList.map((inn) => (
        <section
          key={inn.innings}
          className="rounded-xl border border-slate-200 bg-white shadow-card overflow-hidden"
        >
          <div className="px-4 py-2.5 bg-brand-600 text-white flex items-center justify-between gap-2">
            <h2 className="text-xs sm:text-sm font-bold">
              {inn.battingTeam} Innings {inn.innings}
            </h2>
            <span className="font-mono text-xs sm:text-sm tabular-nums font-bold">
              {inn.runs}/{inn.wickets} ({inn.overs} ov • RR {Number(inn.runRate || 0).toFixed(2)})
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-4">Batter</th>
                  <th className="py-2 px-2 text-right">R</th>
                  <th className="py-2 px-2 text-right">B</th>
                  <th className="py-2 px-2 text-right">4s</th>
                  <th className="py-2 px-2 text-right">6s</th>
                  <th className="py-2 px-4 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(inn.batters || []).map((b) => (
                  <tr key={b.name} className="hover:bg-slate-50">
                    <td className="py-2 px-4">
                      <div className="font-semibold text-slate-900">
                        {b.name}
                        {!b.isOut && b.name === inn.striker ? (
                          <span className="text-brand-500"> *</span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {b.isOut ? b.dismissal : 'not out'}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-slate-900">
                      {b.runs}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600">
                      {b.balls}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600">
                      {b.fours}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600">
                      {b.sixes}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-600">
                      {Number(b.strikeRate || 0).toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2 text-[11px] text-slate-600 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
            <span>Extras</span>
            <span className="font-mono font-semibold text-slate-900">
              {inn.extras?.total ?? 0} (w {inn.extras?.wide ?? 0}, nb {inn.extras?.noBall ?? 0}, b{' '}
              {inn.extras?.bye ?? 0}, lb {inn.extras?.legBye ?? 0})
            </span>
          </div>

          <div className="overflow-x-auto border-t border-slate-200">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-4">Bowler</th>
                  <th className="py-2 px-2 text-right">O</th>
                  <th className="py-2 px-2 text-right">R</th>
                  <th className="py-2 px-2 text-right">W</th>
                  <th className="py-2 px-4 text-right">ECO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(inn.bowlers || []).map((bw) => (
                  <tr key={bw.name} className="hover:bg-slate-50">
                    <td className="py-2 px-4 font-semibold text-slate-800">{bw.name}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600">
                      {bw.overs}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600">
                      {bw.runsConceded}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-brand-700">
                      {bw.wickets}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-600">
                      {Number(bw.economy || 0).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      {summaries.length > 0 ? (
        <section className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-brand-700 flex items-center gap-1.5 mb-2">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            AI Innings Highlights
          </h3>
          <div className="space-y-3">
            {[...summaries].reverse().slice(0, 3).map((s, idx) => (
              <div key={`${s.cycleNumber}-${s.innings}-${idx}`} className="text-xs text-slate-700">
                <p className="font-bold text-slate-900">
                  Cycle #{s.cycleNumber} Inn {s.innings}: {s.headline}
                </p>
                <ul className="mt-1 list-disc list-inside text-slate-700 space-y-0.5">
                  {(s.highlights || []).map((h, hIdx) => (
                    <li key={hIdx}>{h}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
