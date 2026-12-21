import { Ball } from '../models/Ball.js';

const FORBIDDEN_COMMENTARY_HALLUCINATIONS = [
  /\b(mid-?wicket|extra\s+cover|long-?on|long-?off|fine\s+leg|square\s+leg|third\s+man|point|slip|gully|deep\s+cover|cow\s+corner)\b/i,
  /\b(crowd\s+erupts|roars|stadium\s+shakes|diving\s+stop|sprint|smashed\s+into\s+the\s+stands|smiles|furious|celebrates|fist\s+pump)\b/i,
  /\b(career|century\s+record|world\s+cup|average|previous\s+match|hat-?trick)\b/i
];

export function validateCommentaryAgainstBall(line, ball) {
  if (!line || typeof line !== 'string') return false;
  const trimmed = line.trim();
  if (trimmed.length < 6 || trimmed.length > 220) return false;

  // Reject invented shot direction, fielding actions, player reactions, or outside history
  if (FORBIDDEN_COMMENTARY_HALLUCINATIONS.some((rx) => rx.test(trimmed))) {
    return false;
  }

  // Every numeric token in the commentary must exist in the supplied ball facts
  const allowedNumbers = new Set([
    String(ball.over),
    String(ball.over - 1),
    String(ball.legalBallNumberInOver),
    String(ball.runsOffBat),
    String(ball.extras?.runs ?? 0),
    String(ball.totalRuns),
    String(ball.snapshot?.runs ?? 0),
    String(ball.snapshot?.wickets ?? 0),
    String(ball.snapshot?.overs ?? '0.0'),
    ...(String(ball.snapshot?.overs ?? '0.0').split('.'))
  ]);

  const numericTokens = trimmed.match(/\b\d+\b/g) || [];
  for (const num of numericTokens) {
    if (!allowedNumbers.has(num)) return false;
  }

  return true;
}

/**
 * Generates one concise, grounded commentary line strictly from a single ball's data.
 * Features:
 * - Never awaited by the live simulator or WS broadcast
 * - Bounded job concurrency queue
 * - Exponential backoff retries
 * - Factual validation rejecting hallucinated shot directions or numbers
 * - Pending-job recovery from MongoDB after server restarts
 */
export function createCommentaryService({
  aiProvider,
  enabled = true,
  maxConcurrency = 2,
  maxRetries = 2,
  maxPerMinute = 0,
  onCommentaryReady = () => {}
}) {
  const queue = [];
  const queuedKeys = new Set();
  const callTimestamps = [];
  let activeWorkers = 0;

  function hasBudget(ball) {
    if (!maxPerMinute || maxPerMinute <= 0) return true;
    const cutoff = Date.now() - 60000;
    while (callTimestamps.length > 0 && callTimestamps[0] <= cutoff) {
      callTimestamps.shift();
    }
    // Reserve last 2 slots per minute for high-impact events (wickets, 4s, 6s)
    const isHighImpact = Boolean(ball.isWicket || ball.runsOffBat === 4 || ball.runsOffBat === 6);
    const effectiveLimit = isHighImpact ? maxPerMinute : Math.max(1, maxPerMinute - 2);
    if (callTimestamps.length >= effectiveLimit) {
      return false;
    }
    callTimestamps.push(Date.now());
    return true;
  }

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
      systemInstruction: [
        'You are a crisp T20 cricket commentator.',
        'Write EXACTLY ONE engaging sentence (max 22 words) describing ONLY the supplied ball facts.',
        'FORBIDDEN: Do NOT invent shot direction, fielding actions, crowd/player reactions, previous balls, career stats, or any number not present in the JSON.'
      ].join('\n'),
      prompt: `Ball data: ${JSON.stringify(facts)}`,
      temperature: 0.3,
      maxOutputTokens: 60
    });

    return raw.replace(/\s+/g, ' ').replace(/^["']|["']$/g, '').trim();
  }

  async function processJob(job) {
    const { matchId, ball, attempt } = job;
    const key = `${matchId}:${ball.seq}`;

    try {
      const line = await generateSingleLine(ball);
      if (!validateCommentaryAgainstBall(line, ball)) {
        // Keep deterministic fallback commentary — never publish hallucinated line
        queuedKeys.delete(key);
        return;
      }

      await Ball.updateOne(
        { matchId, seq: ball.seq },
        { $set: { aiCommentary: line, commentarySource: 'ai' } }
      );

      onCommentaryReady({
        matchId,
        seq: ball.seq,
        commentary: line
      });
      queuedKeys.delete(key);
    } catch {
      if (attempt < maxRetries) {
        const delay = 150 * Math.pow(2, attempt);
        setTimeout(() => {
          queue.push({ matchId, ball, attempt: attempt + 1 });
          drainQueue();
        }, delay).unref?.();
      } else {
        // Exhausted retries: retain deterministic fallback commentary cleanly
        queuedKeys.delete(key);
      }
    }
  }

  function drainQueue() {
    while (activeWorkers < maxConcurrency && queue.length > 0) {
      const job = queue.shift();
      activeWorkers += 1;
      processJob(job).finally(() => {
        activeWorkers -= 1;
        drainQueue();
      });
    }
  }

  function enqueueBallCommentary(matchId, ball) {
    if (!enabled || !aiProvider?.enabled) return false;
    const key = `${matchId}:${ball.seq}`;
    if (queuedKeys.has(key)) return false;
    if (!hasBudget(ball)) return false;
    queuedKeys.add(key);
    queue.push({ matchId, ball, attempt: 0 });
    setImmediate(drainQueue);
    return true;
  }

  async function recoverPendingJobs(matchId, limit = 15) {
    if (!enabled || !aiProvider?.enabled) return 0;
    const pending = await Ball.find({
      matchId,
      aiCommentary: null,
      commentarySource: 'fallback'
    })
      .sort({ seq: -1 })
      .limit(limit)
      .lean();

    for (const ball of pending.reverse()) {
      enqueueBallCommentary(matchId, ball);
    }
    return pending.length;
  }

  return { enqueueBallCommentary, generateSingleLine, recoverPendingJobs };
}
