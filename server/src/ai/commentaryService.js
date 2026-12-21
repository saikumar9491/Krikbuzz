import { Ball } from '../models/Ball.js';

/**
 * Generates one concise, grounded commentary line strictly from a single ball's data.
 * Executed asynchronously after the ball has been persisted and broadcast so AI
 * latency NEVER blocks the live feed.
 */
export function createCommentaryService({ aiProvider, enabled = true, onCommentaryReady = () => {} }) {
  async function generateSingleLine(ball) {
    const facts = {
      over: `${ball.over - 1}.${ball.legalBallNumberInOver}`,
      batter: ball.batter,
      bowler: ball.bowler,
      battingTeam: ball.battingTeam,
      runsOffBat: ball.runsOffBat,
      extrasType: ball.extras?.type || 'none',
      extrasRuns: ball.extras?.runs || 0,
      totalRuns: ball.totalRuns,
      isWicket: ball.isWicket,
      wicketType: ball.wicketType || null,
      scoreAfterBall: `${ball.snapshot?.runs}/${ball.snapshot?.wickets}`,
      oversAfterBall: ball.snapshot?.overs
    };

    const raw = await aiProvider.generateText({
      systemInstruction:
        'You are a crisp T20 cricket commentator. Write EXACTLY ONE vivid sentence (max 22 words) describing ONLY the ball data provided. Never invent previous balls, partnerships, career stats, stadium weather, or numbers not present in the JSON.',
      prompt: `Ball data: ${JSON.stringify(facts)}`,
      temperature: 0.4,
      maxOutputTokens: 60
    });

    return raw.replace(/\s+/g, ' ').replace(/^["']|["']$/g, '').trim();
  }

  function enqueueBallCommentary(matchId, ball) {
    if (!enabled || !aiProvider?.enabled) return;

    // Deliberately fire-and-forget — never awaited by the live ball simulator
    setImmediate(async () => {
      try {
        const line = await generateSingleLine(ball);
        if (!line) return;

        await Ball.updateOne(
          { matchId, seq: ball.seq },
          { $set: { aiCommentary: line, commentarySource: 'ai' } }
        );

        onCommentaryReady({
          matchId,
          seq: ball.seq,
          commentary: line
        });
      } catch {
        // Keep deterministic fallback commentary silently
      }
    });
  }

  return { enqueueBallCommentary, generateSingleLine };
}
