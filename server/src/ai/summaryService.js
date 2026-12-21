import { Match } from '../models/Match.js';

/**
 * G2: Generates an AI innings summary with 3 highlights when an innings finishes.
 * Strictly grounded in the completed innings snapshot; falls back deterministically.
 */
export function createSummaryService({ aiProvider, onSummaryReady = () => {} }) {
  function buildDeterministicSummary(snapshot, cycleNumber) {
    const topBatter = [...(snapshot.batters || [])].sort(
      (a, b) => b.runs - a.runs || a.balls - b.balls
    )[0];
    const topBowler = [...(snapshot.bowlers || [])].sort(
      (a, b) => b.wickets - a.wickets || a.economy - b.economy
    )[0];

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

    return {
      cycleNumber,
      innings: snapshot.innings,
      battingTeam: snapshot.battingTeam,
      runs: snapshot.runs,
      wickets: snapshot.wickets,
      overs: snapshot.overs,
      headline,
      highlights,
      generatedBy: 'deterministic',
      createdAt: new Date()
    };
  }

  async function generateAndPersist({ matchId, cycleNumber, innings, inningsSnapshot }) {
    let summary = buildDeterministicSummary(inningsSnapshot, cycleNumber);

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
            'Summarize the completed cricket innings using ONLY the JSON facts provided. Reply with valid JSON ONLY: {"headline":"...","highlights":["highlight 1","highlight 2","highlight 3"]}. Never invent any number.',
          prompt: JSON.stringify(facts),
          temperature: 0.2,
          maxOutputTokens: 200
        });

        const match = raw.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          if (parsed.headline && Array.isArray(parsed.highlights) && parsed.highlights.length === 3) {
            summary = {
              ...summary,
              headline: String(parsed.headline),
              highlights: parsed.highlights.map((h) => String(h)),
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
