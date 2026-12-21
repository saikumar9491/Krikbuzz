import React from 'react';
import { Sparkles, Activity } from 'lucide-react';
import { outcomeBadgeStyle } from '../utils/format.js';

const BallRow = React.memo(function BallRow({ ball }) {
  const displayCommentary = ball.aiCommentary || ball.commentary;
  const isAi = Boolean(ball.aiCommentary);
  const overLabel = `${ball.over - 1}.${ball.legalBallNumberInOver}`;

  return (
    <article
      className={`px-4 py-3.5 transition-colors hover:bg-slate-50/80 ${
        ball.isWicket ? 'bg-wicket-50/60' : ball.outcome === '6' ? 'bg-six-50/40' : ''
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div className="flex flex-col items-center shrink-0 w-11 pt-0.5">
          <span
            className={`min-w-[30px] h-7 px-1.5 inline-flex items-center justify-center rounded-md border font-mono text-xs tabular-nums ${outcomeBadgeStyle(
              ball.outcome
            )}`}
          >
            {ball.outcome}
          </span>
          <span className="text-[11px] font-mono tabular-nums text-slate-500 mt-1 font-medium">
            {overLabel}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-xs font-bold text-slate-900">
              {ball.bowler} <span className="font-normal text-slate-400">to</span> {ball.batter}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              {isAi ? (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-100 text-[10px] font-bold"
                  title="AI commentary generated asynchronously from ball data"
                >
                  <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                  AI
                </span>
              ) : null}
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {ball.snapshot?.runs}/{ball.snapshot?.wickets} • #{ball.seq}
              </span>
            </div>
          </div>
          <p className="text-sm text-slate-700 mt-1 leading-relaxed break-words">
            {displayCommentary}
          </p>
          {ball.resultText ? (
            <p className="mt-1.5 inline-block px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-xs font-bold text-brand-700">
              {ball.resultText}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
});

export function BallFeed({ balls = [], loading = false }) {
  if (loading) {
    return (
      <div className="divide-y divide-slate-100" aria-busy="true" aria-label="Loading ball-by-ball feed">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="p-4 flex gap-3">
            <div className="w-10 h-10 rounded-md bg-slate-100 animate-pulse" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-40 rounded bg-slate-100 animate-pulse" />
              <div className="h-3 w-full rounded bg-slate-100 animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (balls.length === 0) {
    return (
      <div className="p-10 text-center">
        <Activity className="w-8 h-8 text-slate-300 mx-auto mb-2" aria-hidden="true" />
        <p className="text-sm font-semibold text-slate-700">Waiting for the next delivery</p>
        <p className="text-xs text-slate-500 mt-1">
          Deliveries arrive automatically over WebSocket every few seconds.
        </p>
      </div>
    );
  }

  return (
    <div
      className="divide-y divide-slate-100"
      role="feed"
      aria-label="Ball-by-ball live commentary"
    >
      {balls.map((ball) => (
        <BallRow key={ball.seq} ball={ball} />
      ))}
    </div>
  );
}
