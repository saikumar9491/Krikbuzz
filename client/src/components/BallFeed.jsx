import React, { useMemo } from 'react';
import { ChevronDown, Sparkles } from 'lucide-react';
import { outcomeAccentBar, outcomeBadgeStyle } from '../utils/format.js';

const BallRow = React.memo(function BallRow({ ball, isLatest }) {
  const overLabel = ball.isLegal
    ? `${ball.over - 1}.${ball.legalBallNumberInOver}`
    : `${ball.over - 1}.${Math.max(1, ball.legalBallNumberInOver || 1)}`;
  const isAi = ball.commentarySource === 'ai' && Boolean(ball.aiCommentary);
  const text = isAi ? ball.aiCommentary : ball.commentary;

  const isBoundary = ball.outcome === '4' || ball.outcome === '6';
  const isWicket = ball.outcome === 'W';
  const pulseClass = isLatest
    ? isWicket
      ? 'animate-wicket-pulse'
      : isBoundary
      ? 'animate-highlight-pulse'
      : 'animate-ball-in'
    : '';

  return (
    <article
      className={`border-l-[3px] px-4 py-3.5 transition-colors hover:bg-arena-800/40 ${outcomeAccentBar(
        ball.outcome
      )} ${pulseClass}`}
    >
      <div className="flex items-start gap-3">
        {/* Over + Ball Badge */}
        <div className="flex flex-col items-center gap-1 shrink-0 w-10">
          <span
            className={`min-w-[32px] h-8 px-1.5 inline-flex items-center justify-center rounded-lg border font-mono text-xs tabular-nums ${outcomeBadgeStyle(
              ball.outcome
            )}`}
          >
            {ball.outcome}
          </span>
          <span className="font-mono text-[10px] tabular-nums text-slate-400 font-semibold">
            {overLabel}
          </span>
        </div>

        {/* Main commentary body */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-300 truncate">
              <strong className="text-ivory font-semibold">{ball.bowler}</strong>
              <span className="text-slate-500"> to </span>
              <strong className="text-ivory font-semibold">{ball.batter}</strong>
            </p>
            <div className="flex items-center gap-2 shrink-0">
              {isAi ? (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-boundary/15 border border-boundary/30 text-[10px] font-bold text-boundary-300"
                  title="AI-generated commentary grounded in this delivery"
                >
                  <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                  AI
                </span>
              ) : null}
              <span className="font-mono text-[11px] tabular-nums text-slate-400 font-semibold">
                {ball.snapshot?.runs ?? 0}/{ball.snapshot?.wickets ?? 0}
              </span>
            </div>
          </div>

          <p className="text-[13px] text-slate-200 mt-1 leading-relaxed">{text}</p>
        </div>
      </div>
    </article>
  );
});

export function BallFeed({
  balls = [],
  overSummaries = [],
  loading = false,
  hasOlder = false,
  loadingOlder = false,
  onLoadOlder
}) {
  const grouped = useMemo(() => {
    const summaryMap = new Map();
    for (const s of overSummaries) {
      summaryMap.set(`${s.innings}-${s.over}`, s);
    }

    const groups = [];
    let current = null;
    for (const b of balls) {
      const key = `${b.cycleNumber || 1}-${b.innings || 1}-${b.over || 1}`;
      if (!current || current.key !== key) {
        current = {
          key,
          cycleNumber: b.cycleNumber || 1,
          innings: b.innings || 1,
          over: b.over || 1,
          bowler: b.bowler,
          balls: [],
          summary: summaryMap.get(`${b.innings || 1}-${b.over || 1}`) || null
        };
        groups.push(current);
      }
      current.balls.push(b);
    }
    return groups;
  }, [balls, overSummaries]);

  if (loading) {
    return (
      <div className="space-y-2.5" aria-busy="true" aria-label="Loading ball commentary">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-20 rounded-xl bg-arena-800/60 border border-arena-700 animate-pulse" />
        ))}
      </div>
    );
  }

  if (balls.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-arena-700 bg-arena-900/50 p-10 text-center text-sm text-slate-400">
        Waiting for the next delivery…
      </div>
    );
  }

  const latestSeq = balls[0]?.seq;

  return (
    <div className="space-y-4">
      {grouped.map((g) => {
        const computedRuns = g.balls.reduce((acc, b) => acc + (b.totalRuns || 0), 0);
        const computedWkts = g.balls.filter((b) => b.isWicket).length;
        const summaryRuns = g.summary ? g.summary.runs : computedRuns;
        const summaryWkts = g.summary ? g.summary.wickets : computedWkts;
        const showSummaryBanner = Boolean(g.summary);

        return (
          <section
            key={g.key}
            aria-label={`Innings ${g.innings} Over ${g.over}`}
            className="rounded-xl border border-arena-700 bg-arena-850 overflow-hidden"
          >
            {/* Over header / summary banner */}
            <header
              className={`px-4 py-2.5 border-b border-arena-700 flex flex-wrap items-center justify-between gap-2 ${
                showSummaryBanner ? 'bg-arena-800/90' : 'bg-arena-900/80'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="font-display font-bold text-xs uppercase tracking-wider text-ivory">
                  Over {g.over}
                </span>
                <span className="text-[11px] text-slate-400">
                  Inn {g.innings} • {g.summary?.bowler || g.bowler}
                </span>
                {showSummaryBanner ? (
                  <span className="px-1.5 py-0.5 rounded bg-brand/12 border border-brand/30 text-[10px] font-bold uppercase tracking-wider text-brand-400">
                    End of Over
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded bg-boundary/12 border border-boundary/30 text-[10px] font-bold uppercase tracking-wider text-boundary-300">
                    In Progress
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                <span className="text-ivory font-bold">{summaryRuns} runs</span>
                {summaryWkts > 0 ? (
                  <span className="text-[#FF8591] font-bold">
                    {summaryWkts} {summaryWkts === 1 ? 'wkt' : 'wkts'}
                  </span>
                ) : null}
                {g.summary?.bucket ? (
                  <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-arena-900 border border-arena-700 text-[10px] text-slate-300">
                    Bucket {g.summary.bucket}
                  </span>
                ) : null}
              </div>
            </header>

            <div className="divide-y divide-arena-700/60">
              {g.balls.map((ball) => (
                <BallRow key={ball.seq} ball={ball} isLatest={ball.seq === latestSeq} />
              ))}
            </div>
          </section>
        );
      })}

      {hasOlder && typeof onLoadOlder === 'function' ? (
        <div className="pt-1 text-center">
          <button
            type="button"
            disabled={loadingOlder}
            onClick={onLoadOlder}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-arena-700 bg-arena-850 hover:bg-arena-800 hover:border-brand/40 text-xs font-semibold text-slate-200 disabled:opacity-50 transition"
          >
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            {loadingOlder ? 'Loading older deliveries…' : 'Load older commentary'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
