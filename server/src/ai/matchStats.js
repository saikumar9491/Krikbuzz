/**
 * Deterministic backend statistics functions grounded strictly in MongoDB records.
 * Every stat snapshot is tagged with `cycleNumber` and `lastSeq` so answers are
 * reproducible and auditable.
 */
export function buildMatchStatsSnapshot(match, balls = [], overSummaries = []) {
  const activeInnings =
    match.inningsData?.find((i) => i.innings === match.innings) || match.inningsData?.[0] || null;
  const sc = match.scorecard || {};

  const batters = activeInnings
    ? [...(activeInnings.batters || [])].sort((a, b) => b.runs - a.runs || a.balls - b.balls)
    : [];
  const allBatters = (match.inningsData || []).flatMap((i) => i.batters || []);

  const bowlers = activeInnings
    ? [...(activeInnings.bowlers || [])].sort(
        (a, b) => b.wickets - a.wickets || a.economy - b.economy
      )
    : [];
  const allBowlers = (match.inningsData || []).flatMap((i) => i.bowlers || []);

  const totalFours = batters.reduce((s, b) => s + (b.fours || 0), 0);
  const totalSixes = batters.reduce((s, b) => s + (b.sixes || 0), 0);

  const fow = activeInnings?.fallOfWickets || [];
  const lastWicket = fow.length > 0 ? fow[fow.length - 1] : null;

  const overByOver = [...overSummaries]
    .sort((a, b) => a.innings - b.innings || a.over - b.over)
    .map((o) => ({
      innings: o.innings,
      over: o.over,
      runs: o.runs,
      wickets: o.wickets,
      bucket: o.bucket,
      bowler: o.bowler
    }));

  const highestOver =
    overByOver.length > 0
      ? [...overByOver].sort((a, b) => b.runs - a.runs || a.over - b.over)[0]
      : null;

  const recentDeliveries = [...balls].slice(-6).map((b) => ({
    seq: b.seq,
    innings: b.innings,
    over: b.over,
    outcome: b.outcome,
    batter: b.batter,
    bowler: b.bowler,
    totalRuns: b.totalRuns,
    isWicket: b.isWicket,
    score: `${b.snapshot?.runs}/${b.snapshot?.wickets}`
  }));

  return {
    meta: {
      matchId: match.matchId,
      title: match.title,
      cycleNumber: match.cycleNumber || 1,
      lastSeq: match.lastSeq || 0,
      innings: match.innings || 1
    },
    currentScore: {
      battingTeam: sc.battingTeam || '',
      bowlingTeam: sc.bowlingTeam || '',
      runs: sc.runs ?? 0,
      wickets: sc.wickets ?? 0,
      legalBalls: sc.legalBalls ?? 0,
      overs: sc.overs || '0.0',
      runRate: sc.runRate ?? 0,
      target: sc.target ?? null,
      requiredRunRate: sc.requiredRunRate ?? null,
      striker: sc.striker || null,
      nonStriker: sc.nonStriker || null,
      currentBowler: sc.currentBowler || null,
      extras: sc.extras || { total: 0, wide: 0, noBall: 0, bye: 0, legBye: 0 }
    },
    topScorer: batters[0] || null,
    batters,
    allBatters,
    leadingWicketTaker: bowlers.some((b) => b.wickets > 0) ? bowlers[0] : bowlers[0] || null,
    bowlers,
    allBowlers,
    boundaries: {
      fours: totalFours,
      sixes: totalSixes,
      total: totalFours + totalSixes
    },
    overByOver,
    highestOver,
    lastWicket,
    recentDeliveries,
    lastResult: match.lastResult || null
  };
}

export function buildAllowedFactMap(stats) {
  const facts = {};
  const sc = stats.currentScore;
  facts['score.current'] = `${sc.battingTeam} ${sc.runs}/${sc.wickets} in ${sc.overs} overs (CRR ${sc.runRate})`;
  facts['score.crr'] = `Current run rate is ${sc.runRate}`;
  if (sc.target !== null) {
    facts['score.rrr'] = `Target is ${sc.target}; required run rate is ${sc.requiredRunRate ?? 'N/A'}`;
  }
  facts['score.extras'] = `Extras: ${sc.extras.total} (wides ${sc.extras.wide}, no-balls ${sc.extras.noBall}, byes ${sc.extras.bye}, leg-byes ${sc.extras.legBye})`;
  facts['boundaries.total'] = `${stats.boundaries.fours} fours and ${stats.boundaries.sixes} sixes (${stats.boundaries.total} total boundaries)`;

  if (stats.topScorer) {
    const b = stats.topScorer;
    facts['batter.top'] = `${b.name}: ${b.runs} runs off ${b.balls} balls (${b.fours} fours, ${b.sixes} sixes, SR ${b.strikeRate})`;
  }
  if (stats.leadingWicketTaker) {
    const bw = stats.leadingWicketTaker;
    facts['bowler.top'] = `${bw.name}: ${bw.wickets} wickets for ${bw.runsConceded} runs in ${bw.overs} overs (econ ${bw.economy})`;
  }
  if (stats.lastWicket) {
    const lw = stats.lastWicket;
    facts['wicket.last'] = `${lw.batter} (${lw.dismissal}) at ${lw.score}/${lw.wicketNumber} (${lw.over} overs)`;
  }
  if (stats.highestOver) {
    const ho = stats.highestOver;
    facts['over.highest'] = `Innings ${ho.innings}, over ${ho.over}: ${ho.runs} runs, ${ho.wickets} wickets (bowled by ${ho.bowler})`;
  }
  if (stats.lastResult) {
    facts['match.result'] = stats.lastResult;
  }
  return facts;
}
