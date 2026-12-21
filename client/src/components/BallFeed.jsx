import React from 'react';
import { Sparkles, Activity } from 'lucide-react';
import { outcomeBadgeStyle } from '../utils/format.js';

export function BallFeed({ balls = [], loading = false }) {
  if (loading) {
    return (
      <div className="space-y-2.5" aria-busy="true" aria-label="Loading ball-by-ball feed">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-16 rounded-xl bg-pitch-900 border border-pitch-800 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (balls.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-pitch-700 bg-pitch-900/50 p-8 text-center">
        <Activity className="w-8 h-8 text-slate-500 mx-auto mb-2" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-300">Waiting for the next delivery</p>
        <p className="text-xs text-slate-500 mt-1">
          Balls arrive automatically over WebSocket every few seconds.
        </p>
      </div>
    );
  }

  return (
    <div
      className="space-y-2"
      role="feed"
      aria-label="Ball-by-ball live commentary"
      aria-live="polite"
    >
      {balls.map((ball) => {
        const displayCommentary = ball.aiCommentary || ball.commentary;
        const isAi = Boolean(ball.aiCommentary);
        const overLabel = `${ball.over - 1}.${ball.legalBallNumberInOver}`;

        return (
          <article
            key={ball.seq}
            className={`rounded-xl border p-3 transition-colors ${
              ball.isWicket
                ? 'border-wicket-500/40 bg-wicket-500/5'
                : ball.outcome === '6'
                ? 'border-six-500/35 bg-six-500/5'
                : ball.outcome === '4'
                ? 'border-boundary-500/30 bg-boundary-500/5'
                : 'border-pitch-800 bg-pitch-900/80'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="flex flex-col items-center shrink-0 w-12">
                <span
                  className={`min-w-[36px] h-8 px-2 inline-flex items-center justify-center rounded-lg border font-mono text-sm tabular-nums ${outcomeBadgeStyle(
                    ball.outcome
                  )}`}
                >
                  {ball.outcome}
                </span>
                <span className="text-[10px] font-mono tabular-nums text-slate-400 mt-1">
                  {overLabel}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-xs font-semibold text-slate-200 truncate">
                    {ball.bowler} <span className="text-slate-500">to</span> {ball.batter}
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    {isAi ? (
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 text-[10px] font-medium"
                        title="AI commentary generated asynchronously from ball data"
                      >
                        <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                        AI
                      </span>
                    ) : null}
                    <span className="text-[10px] font-mono tabular-nums text-slate-400">
                      {ball.snapshot?.runs}/{ball.snapshot?.wickets} • #{ball.seq}
                    </span>
                  </div>
                </div>
                <p className="text-sm text-slate-200 mt-1 leading-snug">{displayCommentary}</p>
                {ball.resultText ? (
                  <p className="mt-1.5 text-xs font-semibold text-boundary-400">
                    Match result: {ball.resultText}
                  </p>
                ) : null}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
