/**
 * Deterministic single-line commentary strictly grounded in the ball data.
 * Used immediately on broadcast so AI latency never blocks the live feed,
 * and as a safe fallback if the LLM provider is unavailable.
 */
export function buildFallbackCommentary(ball) {
  const { batter, bowler, runsOffBat, extras, isWicket, wicketType, totalRuns, over, ballInOver } =
    ball;
  const tag = `${over - 1}.${ball.legalBallNumberInOver}`;

  if (isWicket) {
    const how = wicketType || 'out';
    return `${tag} WICKET! ${bowler} strikes — ${batter} is ${how}!`;
  }

  if (extras?.type === 'wide') {
    return extras.runs > 1
      ? `${tag} Wide ball from ${bowler}, ${extras.runs} extras conceded.`
      : `${tag} Wide down the leg side from ${bowler}, 1 extra run.`;
  }

  if (extras?.type === 'noBall') {
    return runsOffBat > 0
      ? `${tag} No ball! ${batter} still takes ${runsOffBat} off ${bowler} (${totalRuns} total).`
      : `${tag} No ball overstepped by ${bowler}, ${totalRuns} extra run.`;
  }

  if (extras?.type === 'bye') {
    return `${tag} Byes — ${extras.runs} run${extras.runs === 1 ? '' : 's'} off ${bowler}.`;
  }

  if (extras?.type === 'legBye') {
    return `${tag} Leg bye — ${extras.runs} run${extras.runs === 1 ? '' : 's'} taken by ${batter}.`;
  }

  if (runsOffBat === 6) {
    return `${tag} SIX! ${batter} launches ${bowler} cleanly over the ropes!`;
  }
  if (runsOffBat === 4) {
    return `${tag} FOUR! ${batter} pierces the field off ${bowler}.`;
  }
  if (runsOffBat === 3) {
    return `${tag} Good running — ${batter} picks up 3 off ${bowler}.`;
  }
  if (runsOffBat === 2) {
    return `${tag} ${batter} works ${bowler} into the gap for 2 runs.`;
  }
  if (runsOffBat === 1) {
    return `${tag} ${batter} rotates strike with a single off ${bowler}.`;
  }
  return `${tag} Dot ball — tidy delivery from ${bowler} to ${batter}.`;
}
