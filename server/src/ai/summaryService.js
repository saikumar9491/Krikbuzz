import { Match } from '../models/Match.js';
import { Ball } from '../models/Ball.js';
import { OverSummary } from '../models/OverSummary.js';

/**
 * Extracts exact numeric tokens so substring collisions (e.g. "42" inside "142") cannot pass.
 */
function extractNumericTokens(text) {
  const matches = String(text || '').match(/\b\d+(?:\.\d+)?\b/g) || [];
  const tokens = new Set();
  for (const tok of matches) {
    tokens.add(tok);
    if (tok.includes('.')) {
      const [intPart, decPart] = tok.split('.');
      tokens.add(intPart);
      if (decPart !== undefined) tokens.add(decPart);
    }
  }
  return tokens;
}

/**
 * Verifies every number in the AI-generated headline, narrative summary, and 3 highlights
 * matches a whole numeric token in the grounded innings facts snapshot.
 */
export function verifySummaryAgainstFacts(headline, highlights, facts, summaryText = '') {
  if (!headline || typeof headline !== 'string') return false;
  if (!Array.isArray(highlights) || highlights.length !== 3) return false;
  if (highlights.some((h) => typeof h !== 'string' || h.trim().length < 4)) return false;

  const allowedNumbers = extractNumericTokens(JSON.stringify(facts));
  const combinedText = `${headline} ${summaryText || ''} ${highlights.join(' ')}`;
  const claimedNumbers = combinedText.match(/\b\d+(?:\.\d+)?\b/g) || [];

  for (const num of claimedNumbers) {
    if (!allowedNumbers.has(num)) return false;
  }
  return true;
}

/**
 * G2: Generates an AI innings summary with 3 highlights, narrative summary,
 * and ball-linked turning points when an innings finishes.
 * Strictly grounded in the completed innings snapshot; falls back deterministically.
 */
export function createSummaryService({ aiProvider, onSummaryReady = () => {} }) {
  function buildDeterministicSummary(snapshot, cycleNumber, { biggestOver = null, turningPoints = [] } = {}) {
    const topBatter = [...(snapshot.batters || [])].sort(
      (a, b) => b.runs - a.runs || a.balls - b.balls
    )[0];
    const topBowler = [...(snapshot.bowlers || [])].sort(
      (a, b) => b.wickets - a.wickets || a.economy - b.economy
    )[0];

    const topScorerObj = topBatter
      ? {
          name: topBatter.name,
          team: snapshot.battingTeam,
          runs: topBatter.runs,
          balls: topBatter.balls,
          fours: topBatter.fours,
          sixes: topBatter.sixes,
          strikeRate: topBatter.strikeRate
        }
      : null;

    const bestBowlerObj = topBowler
      ? {
          name: topBowler.name,
          team: snapshot.bowlingTeam,
          wickets: topBowler.wickets,
          runsConceded: topBowler.runsConceded,
          overs: topBowler.overs,
          economy: topBowler.economy
        }
      : null;

    const headline = `${snapshot.battingTeam} posted ${snapshot.runs}/${snapshot.wickets} in ${snapshot.overs} overs (RR ${snapshot.runRate}).`;
    const highlights = [
      topBatter
        ? `Top scorer: ${topBatter.name} made ${topBatter.runs} (${topBatter.balls} balls, ${topBatter.fours}x4, ${topBatter.sixes}x6).`
        : `${snapshot.battingTeam} scored ${snapshot.runs} runs.`,
      topBowler
        ? `Best bowler: ${topBowler.name} finished with ${topBowler.wickets}/${topBowler.runsConceded} in ${topBowler.overs} overs.`
        : `${snapshot.bowlingTeam} picked up ${snapshot.wickets} wickets.`,
      `Extras contributed ${snapshot.extras?.total ?? 0} runs (${snapshot.extras?.wide ?? 0}w, ${snapshot.extras?.noBall ?? 0}nb, ${snapshot.extras?.bye ?? 0}b, ${snapshot.extras?.legBye ?? 0}lb).`
    ];

    const sentences = [
      `${snapshot.battingTeam} finished innings ${snapshot.innings} on ${snapshot.runs}/${snapshot.wickets} from ${snapshot.overs} overs at a run rate of ${snapshot.runRate}.`,
      topBatter
        ? `${topBatter.name} led the batting with ${topBatter.runs} runs off ${topBatter.balls} balls, including ${topBatter.fours} fours and ${topBatter.sixes} sixes.`
        : `${snapshot.battingTeam} reached ${snapshot.runs} runs in their allotted overs.`,
      topBowler
        ? `For ${snapshot.bowlingTeam}, ${topBowler.name} was the standout bowler with figures of ${topBowler.wickets}/${topBowler.runsConceded} in ${topBowler.overs} overs.`
        : `${snapshot.bowlingTeam} claimed ${snapshot.wickets} wickets during the innings.`,
      biggestOver
        ? `The most productive over was Over ${biggestOver.over}, which yielded ${biggestOver.runs} runs.`
        : `Extras added ${snapshot.extras?.total ?? 0} runs to the total.`
    ];

    return {
      cycleNumber,
      innings: snapshot.innings,
      battingTeam: snapshot.battingTeam,
      runs: snapshot.runs,
      wickets: snapshot.wickets,
      overs: snapshot.overs,
      runRate: snapshot.runRate ?? 0,
      headline,
      summary: sentences.join(' '),
      highlights,
      topScorer: topScorerObj,
      bestBowler: bestBowlerObj,
      biggestOver,
      turningPoints,
      generatedBy: 'deterministic',
      createdAt: new Date()
    };
  }

  async function loadInningsExtras({ matchId, cycleNumber, innings }) {
    let biggestOver = null;
    let turningPoints = [];
    try {
      const [overs, keyBalls] = await Promise.all([
        OverSummary.find({ matchId, cycleNumber, innings }).sort({ runs: -1, over: 1 }).limit(1).lean(),
        Ball.find({
          matchId,
          cycleNumber,
          innings,
          $or: [{ isWicket: true }, { outcome: '6' }]
        })
          .sort({ seq: 1 })
          .limit(6)
          .lean()
      ]);

      if (overs.length > 0) {
        const o = overs[0];
        biggestOver = {
          over: o.over,
          runs: o.runs,
          wickets: o.wickets,
          bowler: o.bowler
        };
      }

      turningPoints = keyBalls.slice(0, 4).map((b) => ({
        seq: b.seq,
        over: b.over,
        ball: b.legalBallNumberInOver ?? 0,
        overLabel: `${Math.max(0, (b.over ?? 1) - 1)}.${b.legalBallNumberInOver ?? 0}`,
        outcome: b.outcome,
        title: b.isWicket
          ? `${b.bowler} dismissed ${b.batter} (${b.dismissalType || 'wicket'})`
          : `${b.batter} hit a six off ${b.bowler}`,
        scoreAfter: `${b.snapshot?.runs ?? 0}/${b.snapshot?.wickets ?? 0}`
      }));
    } catch {
      // Safe fallback if DB query is unavailable
    }
    return { biggestOver, turningPoints };
  }

  async function generateAndPersist({ matchId, cycleNumber, innings, inningsSnapshot }) {
    const extras = await loadInningsExtras({ matchId, cycleNumber, innings });
    let summary = buildDeterministicSummary(inningsSnapshot, cycleNumber, extras);

    if (aiProvider?.enabled) {
      try {
        const facts = {
          innings,
          battingTeam: inningsSnapshot.battingTeam,
          bowlingTeam: inningsSnapshot.bowlingTeam,
          runs: inningsSnapshot.runs,
          wickets: inningsSnapshot.wickets,
          overs: inningsSnapshot.overs,
          runRate: inningsSnapshot.runRate,
          extras: inningsSnapshot.extras,
          biggestOver: extras.biggestOver,
          turningPoints: extras.turningPoints.map((tp) => ({
            overLabel: tp.overLabel,
            title: tp.title,
            scoreAfter: tp.scoreAfter
          })),
          topBatters: [...(inningsSnapshot.batters || [])]
            .sort((a, b) => b.runs - a.runs)
            .slice(0, 3)
            .map((b) => ({ name: b.name, runs: b.runs, balls: b.balls, fours: b.fours, sixes: b.sixes })),
          topBowlers: [...(inningsSnapshot.bowlers || [])]
            .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)
            .slice(0, 3)
            .map((bw) => ({ name: bw.name, wickets: bw.wickets, runs: bw.runsConceded, overs: bw.overs }))
        };

        const raw = await aiProvider.generateText({
          systemInstruction:
            'Summarize the completed cricket innings using ONLY the JSON facts provided. Reply with valid JSON ONLY: {"headline":"...","summary":"3 to 4 factual sentences summarizing the innings.","highlights":["highlight 1","highlight 2","highlight 3"]}. Never invent any number or player.',
          prompt: JSON.stringify(facts),
          temperature: 0.2,
          maxOutputTokens: 320
        });

        const match = raw.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          const candidateSummary = typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
          if (verifySummaryAgainstFacts(parsed.headline, parsed.highlights, facts, candidateSummary)) {
            summary = {
              ...summary,
              headline: String(parsed.headline).trim(),
              summary: candidateSummary || summary.summary,
              highlights: parsed.highlights.map((h) => String(h).trim()),
              generatedBy: 'ai'
            };
          }
        }
      } catch {
        // Keep deterministic summary
      }
    }

    await Match.updateOne(
      { matchId },
      {
        $push: {
          inningsSummaries: {
            $each: [summary],
            $slice: -10
          }
        }
      }
    );

    onSummaryReady({ matchId, cycleNumber, innings, summary });
    return summary;
  }

  return { generateAndPersist };
}
