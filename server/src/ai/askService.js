import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { OverSummary } from '../models/OverSummary.js';
import { notFound } from '../utils/errors.js';

const UNANSWERABLE_PATTERNS = [
  /\b(weather|rain|temperature|humidity|forecast|wind)\b/i,
  /\b(toss|umpire|referee|crowd|attendance|ticket|spectator)\b/i,
  /\b(career|odi|test\s+match|world\s+cup|ipl\s+20\d\d|history|previous\s+match|last\s+year|all[-\s]time|highest\s+ever|born|age|salary|contract|net\s+worth|wife|girlfriend|injury)\b/i,
  /\b(who\s+will\s+win|predict|prediction|guarantee|odds|betting|future\s+score|next\s+ball|will\s+they\s+win)\b/i,
  /\b(pitch\s+report|speed|km\/h|mph|swing\s+degree|hawk[-\s]?eye|drs\s+distance)\b/i
];

function buildGroundedFacts(match, recentBalls, recentOvers) {
  const activeInnings =
    match.inningsData?.find((i) => i.innings === match.innings) || match.inningsData?.[0] || null;

  const inningsSummary = (match.inningsData || []).map((inn) => ({
    innings: inn.innings,
    battingTeam: inn.battingTeam,
    bowlingTeam: inn.bowlingTeam,
    runs: inn.runs,
    wickets: inn.wickets,
    overs: inn.overs,
    runRate: inn.runRate,
    extras: inn.extras,
    batters: [...(inn.batters || [])]
      .sort((a, b) => b.runs - a.runs || a.balls - b.balls)
      .map((b) => ({
        name: b.name,
        runs: b.runs,
        balls: b.balls,
        fours: b.fours,
        sixes: b.sixes,
        strikeRate: b.strikeRate,
        out: b.isOut,
        dismissal: b.dismissal
      })),
    bowlers: [...(inn.bowlers || [])]
      .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)
      .map((bw) => ({
        name: bw.name,
        overs: bw.overs,
        runsConceded: bw.runsConceded,
        wickets: bw.wickets,
        wides: bw.wides,
        noBalls: bw.noBalls,
        economy: bw.economy
      })),
    fallOfWickets: inn.fallOfWickets || []
  }));

  return {
    matchId: match.matchId,
    title: match.title,
    format: match.format,
    cycleNumber: match.cycleNumber,
    currentInnings: match.innings,
    status: match.status,
    target: match.target,
    lastResult: match.lastResult,
    scorecard: match.scorecard,
    activeInningsTopBatter: activeInnings
      ? [...(activeInnings.batters || [])].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0] ||
        null
      : null,
    activeInningsTopBowler: activeInnings
      ? [...(activeInnings.bowlers || [])].sort(
          (a, b) => b.wickets - a.wickets || a.economy - b.economy
        )[0] || null
      : null,
    innings: inningsSummary,
    completedOvers: recentOvers.map((o) => ({
      innings: o.innings,
      over: o.over,
      runs: o.runs,
      wickets: o.wickets,
      bucket: o.bucket,
      bowler: o.bowler
    })),
    recentBalls: recentBalls.map((b) => ({
      seq: b.seq,
      innings: b.innings,
      over: b.over,
      outcome: b.outcome,
      batter: b.batter,
      bowler: b.bowler,
      totalRuns: b.totalRuns,
      isWicket: b.isWicket,
      score: `${b.snapshot?.runs}/${b.snapshot?.wickets}`
    }))
  };
}

function answerDeterministically(question, facts) {
  const q = question.toLowerCase();
  const sc = facts.scorecard || {};

  if (!facts.recentBalls?.length && (sc.legalBalls || 0) === 0 && (sc.runs || 0) === 0) {
    return 'I do not have enough match data yet because no deliveries have been bowled in the current cycle.';
  }

  if (/\b(top\s*scorer|highest\s*scorer|most\s*runs|leading\s*batter|best\s*batter)\b/i.test(q)) {
    const b = facts.activeInningsTopBatter;
    if (!b) return 'I do not have batter statistics in the match data yet.';
    return `${b.name} is the top scorer in innings ${facts.currentInnings} with ${b.runs} runs off ${b.balls} ball${b.balls === 1 ? '' : 's'} (${b.fours} fours, ${b.sixes} sixes, SR ${b.strikeRate}).`;
  }

  if (/\b(top\s*bowler|most\s*wickets|leading\s*wicket|best\s*bowler)\b/i.test(q)) {
    const bw = facts.activeInningsTopBowler;
    if (!bw) return 'I do not have bowler statistics in the match data yet.';
    return `${bw.name} leads the bowling in innings ${facts.currentInnings} with ${bw.wickets} wicket${bw.wickets === 1 ? '' : 's'} for ${bw.runsConceded} runs in ${bw.overs} overs (econ ${bw.economy}).`;
  }

  if (/\b(score|runs|wickets|overs|status|current)\b/i.test(q) && !/\b(extra|last\s+over|last\s+ball|required)\b/i.test(q)) {
    const targetBit = sc.target ? ` Target is ${sc.target} (RRR ${sc.requiredRunRate ?? 'N/A'}).` : '';
    return `${sc.battingTeam} are ${sc.runs}/${sc.wickets} in ${sc.overs} overs (CRR ${sc.runRate}) in innings ${facts.currentInnings}.${targetBit}`;
  }

  if (/\b(run\s*rate|crr|rrr|required|target|chase|need)\b/i.test(q)) {
    if (sc.target) {
      const need = Math.max(0, sc.target - sc.runs);
      return `Current run rate is ${sc.runRate}. ${sc.battingTeam} need ${need} more runs to reach the target of ${sc.target} (RRR ${sc.requiredRunRate ?? 'N/A'}).`;
    }
    return `Current run rate is ${sc.runRate} (${sc.runs}/${sc.wickets} in ${sc.overs} overs). There is no target yet because this is the first innings.`;
  }

  if (/\b(extra|wide|no\s*ball|bye|leg\s*bye)\b/i.test(q)) {
    const e = sc.extras || { total: 0, wide: 0, noBall: 0, bye: 0, legBye: 0 };
    return `Extras in innings ${facts.currentInnings}: ${e.total} total (${e.wide} wides, ${e.noBall} no-balls, ${e.bye} byes, ${e.legBye} leg-byes).`;
  }

  if (/\b(last\s*over|previous\s*over|recent\s*over)\b/i.test(q)) {
    const lastOver = facts.completedOvers?.[facts.completedOvers.length - 1];
    if (!lastOver) {
      return 'No over has been completed in this match cycle yet, so I cannot report a completed over total.';
    }
    return `Innings ${lastOver.innings}, over ${lastOver.over} (bowled by ${lastOver.bowler}): ${lastOver.runs} runs and ${lastOver.wickets} wicket${lastOver.wickets === 1 ? '' : 's'} (bucket ${lastOver.bucket}).`;
  }

  if (/\b(last\s*ball|latest\s*ball|previous\s*ball|recent\s*ball)\b/i.test(q)) {
    const last = facts.recentBalls?.[facts.recentBalls.length - 1];
    if (!last) return 'No deliveries have been recorded yet.';
    return `Latest ball (seq ${last.seq}, over ${last.over}): ${last.bowler} to ${last.batter} — outcome ${last.outcome} (${last.totalRuns} run${last.totalRuns === 1 ? '' : 's'}${last.isWicket ? ', WICKET' : ''}). Score: ${last.score}.`;
  }

  if (/\b(striker|non[-\s]?striker|batting\s+now|at\s+the\s+crease|bowling\s+now|bowler)\b/i.test(q)) {
    return `At the crease: ${sc.striker} (striker) and ${sc.nonStriker} (non-striker). Current bowler: ${sc.currentBowler}.`;
  }

  // Check if user asks about a specific player present in the match data
  const allBatters = facts.innings.flatMap((i) => i.batters);
  const allBowlers = facts.innings.flatMap((i) => i.bowlers);
  const matchedBatter = allBatters.find((b) => {
    const lastName = b.name.split(' ').pop().toLowerCase();
    return q.includes(b.name.toLowerCase()) || (lastName.length >= 4 && q.includes(lastName));
  });
  if (matchedBatter) {
    return `${matchedBatter.name} has scored ${matchedBatter.runs} runs off ${matchedBatter.balls} balls (${matchedBatter.fours} fours, ${matchedBatter.sixes} sixes, SR ${matchedBatter.strikeRate}, ${matchedBatter.out ? matchedBatter.dismissal : 'not out'}).`;
  }
  const matchedBowler = allBowlers.find((bw) => {
    const lastName = bw.name.split(' ').pop().toLowerCase();
    return q.includes(bw.name.toLowerCase()) || (lastName.length >= 4 && q.includes(lastName));
  });
  if (matchedBowler) {
    return `${matchedBowler.name} has bowled ${matchedBowler.overs} overs, conceding ${matchedBowler.runsConceded} runs and taking ${matchedBowler.wickets} wicket${matchedBowler.wickets === 1 ? '' : 's'} (economy ${matchedBowler.economy}).`;
  }

  // Refuse unsupported/unknown questions instead of inventing stats
  return `I cannot answer that from the stored match data. I can only report verified live stats for ${facts.title} (currently ${sc.battingTeam} ${sc.runs}/${sc.wickets} in ${sc.overs} overs), such as top scorer, top bowler, run rate, extras, recent overs, or player figures.`;
}

function isOutOfScope(question) {
  return UNANSWERABLE_PATTERNS.some((rx) => rx.test(question));
}

export function createAskService({ aiProvider }) {
  async function askMatch({ matchId, question }) {
    const trimmed = String(question || '').trim();
    const match = await Match.findOne({ matchId }).lean();
    if (!match) throw notFound(`Match "${matchId}" not found`);

    // Immediate refusal for out-of-scope questions so the AI never fabricates external facts
    if (isOutOfScope(trimmed)) {
      return {
        answer:
          'I can only answer questions using the stored match data for this game. I do not have data on that topic (such as weather, toss, career history, or future predictions), so I will not guess or invent numbers.',
        grounded: true,
        source: 'guardrail'
      };
    }

    const [recentBalls, recentOvers] = await Promise.all([
      Ball.find({ matchId, cycleNumber: match.cycleNumber }).sort({ seq: -1 }).limit(18).lean(),
      OverSummary.find({ matchId, cycleNumber: match.cycleNumber })
        .sort({ innings: -1, over: -1 })
        .limit(10)
        .lean()
    ]);

    const facts = buildGroundedFacts(match, recentBalls.reverse(), recentOvers.reverse());

    if (aiProvider?.enabled) {
      try {
        const aiAnswer = await aiProvider.generateText({
          systemInstruction: [
            'You are Krikbuzz Live Match Analyst.',
            'STRICT GROUNDING RULES:',
            '1. Answer using ONLY facts and numbers explicitly present in the provided MATCH_FACTS JSON.',
            '2. NEVER invent, estimate, extrapolate, or recall outside cricket statistics, history, weather, toss details, or future outcomes.',
            '3. If the answer cannot be directly derived from MATCH_FACTS, reply clearly: "I cannot answer that from the stored match data."',
            '4. Keep answers concise (1-3 sentences).'
          ].join('\n'),
          prompt: `MATCH_FACTS:\n${JSON.stringify(facts)}\n\nQUESTION: ${trimmed}`,
          temperature: 0,
          maxOutputTokens: 180
        });

        if (aiAnswer) {
          return { answer: aiAnswer.trim(), grounded: true, source: 'ai' };
        }
      } catch {
        // Safe deterministic fallback grounded in the exact same verified facts
      }
    }

    const fallback = answerDeterministically(trimmed, facts);
    return { answer: fallback, grounded: true, source: 'deterministic' };
  }

  return { askMatch };
}
