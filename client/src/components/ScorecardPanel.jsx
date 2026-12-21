import React from 'react';
import { Sparkles } from 'lucide-react';

export function ScorecardPanel({ match }) {
  const inningsList = match?.inningsData || [];
  const summaries = match?.inningsSummaries || [];

  if (inningsList.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-pitch-700 bg-pitch-900/50 p-8 text-center text-sm text-slate-400">
        No scorecard data yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {inningsList.map((inn) => (
        <section
          key={inn.innings}
          className="rounded-2xl border border-pitch-800 bg-pitch-900 overflow-hidden"
        >
          <div className="px-4 py-3 bg-pitch-850 border-b border-pitch-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">
              Innings {inn.innings}: {inn.battingTeam}
            </h2>
            <span className="font-mono text-sm tabular-nums text-turf-400 font-bold">
              {inn.runs}/{inn.wickets} ({inn.overs} ov, RR {Number(inn.runRate || 0).toFixed(2)})
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] uppercase tracking-wider text-slate-400 bg-pitch-950/40 border-b border-pitch-800">
                <tr>
                  <th className="py-2 px-3">Batter</th>
                  <th className="py-2 px-2 text-right">R</th>
                  <th className="py-2 px-2 text-right">B</th>
                  <th className="py-2 px-2 text-right">4s</th>
                  <th className="py-2 px-2 text-right">6s</th>
                  <th className="py-2 px-3 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pitch-800/60">
                {(inn.batters || []).map((b) => (
                  <tr key={b.name} className="hover:bg-pitch-850/60">
                    <td className="py-2 px-3">
                      <div className="font-medium text-slate-100">
                        {b.name}
                        {!b.isOut && b.name === inn.striker ? ' *' : ''}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {b.isOut ? b.dismissal : 'not out'}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-white">
                      {b.runs}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-300">
                      {b.balls}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-300">
                      {b.fours}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-300">
                      {b.sixes}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-300">
                      {Number(b.strikeRate || 0).toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2 text-[11px] text-slate-400 border-t border-pitch-800 bg-pitch-950/30">
            Extras: <span className="font-mono text-slate-200">{inn.extras?.total ?? 0}</span> (W{' '}
            {inn.extras?.wide ?? 0}, NB {inn.extras?.noBall ?? 0}, B {inn.extras?.bye ?? 0}, LB{' '}
            {inn.extras?.legBye ?? 0})
          </div>

          <div className="overflow-x-auto border-t border-pitch-800">
            <table className="w-full text-xs text-left">
              <thead className="text-[11px] uppercase tracking-wider text-slate-400 bg-pitch-950/40 border-b border-pitch-800">
                <tr>
                  <th className="py-2 px-3">Bowler</th>
                  <th className="py-2 px-2 text-right">O</th>
                  <th className="py-2 px-2 text-right">R</th>
                  <th className="py-2 px-2 text-right">W</th>
                  <th className="py-2 px-3 text-right">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pitch-800/60">
                {(inn.bowlers || []).map((bw) => (
                  <tr key={bw.name} className="hover:bg-pitch-850/60">
                    <td className="py-2 px-3 font-medium text-slate-200">{bw.name}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-300">
                      {bw.overs}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-300">
                      {bw.runsConceded}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-turf-400">
                      {bw.wickets}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-300">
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
        <section className="rounded-2xl border border-sky-500/30 bg-sky-500/5 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5 mb-2">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Innings Summaries (Highlights)
          </h3>
          <div className="space-y-3">
            {[...summaries].reverse().slice(0, 3).map((s, idx) => (
              <div key={`${s.cycleNumber}-${s.innings}-${idx}`} className="text-xs text-slate-200">
                <p className="font-semibold text-white">
                  Cycle #{s.cycleNumber} Inn {s.innings}: {s.headline}
                </p>
                <ul className="mt-1 list-disc list-inside text-slate-300 space-y-0.5">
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
