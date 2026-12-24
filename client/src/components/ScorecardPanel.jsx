import React from 'react';
import { Sparkles } from 'lucide-react';
import { PlayerPortrait, TeamFlag } from './CricketAssets.jsx';

export function ScorecardPanel({ match }) {
  const inningsList = match?.inningsData || [];
  const summaries = match?.inningsSummaries || [];

  if (inningsList.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-arena-700 bg-arena-900/50 p-10 text-center text-sm text-slate-400">
        No scorecard data yet.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {inningsList.map((inn) => (
        <section
          key={inn.innings}
          className="rounded-xl border border-arena-700 bg-arena-850 overflow-hidden shadow-surface"
        >
          <div className="px-4 py-3 bg-gradient-to-r from-arena-800 to-arena-850 border-b border-arena-700 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <TeamFlag teamName={inn.battingTeam} size="sm" />
              <h2 className="font-display text-sm font-bold text-ivory">
                {inn.battingTeam} — Innings {inn.innings}
              </h2>
            </div>
            <span className="font-mono text-xs sm:text-sm tabular-nums font-bold text-brand-400">
              {inn.runs}/{inn.wickets} ({inn.overs} ov • RR {Number(inn.runRate || 0).toFixed(2)})
            </span>
          </div>

          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-xs text-left min-w-[420px]">
              <thead className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-arena-900/80 border-b border-arena-700">
                <tr>
                  <th className="py-2.5 px-4">Batter</th>
                  <th className="py-2.5 px-2 text-right">R</th>
                  <th className="py-2.5 px-2 text-right">B</th>
                  <th className="py-2.5 px-2 text-right">4s</th>
                  <th className="py-2.5 px-2 text-right">6s</th>
                  <th className="py-2.5 px-4 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-arena-700/50">
                {(inn.batters || []).map((b, idx) => {
                  const isActive = !b.isOut && (b.name === inn.striker || b.name === inn.nonStriker);
                  return (
                    <tr
                      key={b.name}
                      className={`transition-colors hover:bg-arena-800/50 ${
                        isActive
                          ? 'bg-brand/[0.06]'
                          : idx % 2 === 1
                          ? 'bg-arena-900/35'
                          : ''
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <PlayerPortrait name={b.name} team={inn.battingTeam} size="sm" />
                          <div className="min-w-0">
                            <div className="font-semibold text-ivory flex items-center gap-1.5">
                              {isActive ? (
                                <span
                                  className="w-1.5 h-1.5 rounded-full bg-brand shrink-0"
                                  aria-label="Currently batting"
                                />
                              ) : null}
                              <span className="truncate">
                                {b.name}
                                {!b.isOut && b.name === inn.striker ? (
                                  <span className="text-brand font-bold"> *</span>
                                ) : null}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {b.isOut ? b.dismissal : 'not out'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-ivory">
                        {b.runs}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                        {b.balls}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-boundary-300">
                        {b.fours}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-gold-300">
                        {b.sixes}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">
                        {Number(b.strikeRate || 0).toFixed(1)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2.5 text-[11px] text-slate-300 border-t border-arena-700 bg-arena-900/70 flex items-center justify-between gap-2">
            <span className="uppercase tracking-wider font-semibold text-slate-400 text-[10px]">
              Extras
            </span>
            <span className="font-mono font-semibold text-ivory">
              {inn.extras?.total ?? 0}{' '}
              <span className="text-slate-400 font-normal">
                (w {inn.extras?.wide ?? 0}, nb {inn.extras?.noBall ?? 0}, b {inn.extras?.bye ?? 0}, lb{' '}
                {inn.extras?.legBye ?? 0})
              </span>
            </span>
          </div>

          <div className="overflow-x-auto scrollbar-thin border-t border-arena-700">
            <table className="w-full text-xs text-left min-w-[380px]">
              <thead className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-arena-900/80 border-b border-arena-700">
                <tr>
                  <th className="py-2.5 px-4">Bowler</th>
                  <th className="py-2.5 px-2 text-right">O</th>
                  <th className="py-2.5 px-2 text-right">R</th>
                  <th className="py-2.5 px-2 text-right">W</th>
                  <th className="py-2.5 px-4 text-right">ECO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-arena-700/50">
                {(inn.bowlers || []).map((bw, idx) => (
                  <tr
                    key={bw.name}
                    className={`hover:bg-arena-800/50 transition-colors ${
                      idx % 2 === 1 ? 'bg-arena-900/35' : ''
                    }`}
                  >
                    <td className="py-2.5 px-4 font-semibold text-slate-200">
                      <div className="flex items-center gap-2.5">
                        <PlayerPortrait name={bw.name} team={inn.bowlingTeam} size="sm" />
                        <span className="truncate">{bw.name}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                      {bw.overs}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-300">
                      {bw.runsConceded}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-[#FF8591]">
                      {bw.wickets}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">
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
        <section className="rounded-xl border border-brand/30 bg-brand/[0.05] p-4 space-y-3">
          <h3 className="text-xs font-display font-bold uppercase tracking-wider text-brand-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            AI Innings Highlights
          </h3>
          {[...summaries].reverse().slice(0, 3).map((s, idx) => (
            <div key={`${s.cycleNumber}-${s.innings}-${idx}`} className="text-xs text-slate-300">
              <p className="font-bold text-ivory">
                Innings {s.innings}: {s.headline}
              </p>
              <ul className="mt-1 list-disc list-inside text-slate-300 space-y-0.5">
                {(s.highlights || []).map((h, hIdx) => (
                  <li key={hIdx}>{h}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ) : null}
    </div>
  );
}
