import { Router } from 'express';
import { z } from 'zod';
import { PREDICTION_BUCKETS } from '../models/Prediction.js';
import { Match } from '../models/Match.js';
import { asyncHandler, validateBody } from '../middleware/errorHandler.js';
import { createInitialMatchData } from '../engine/scoringEngine.js';
import { getBallsSince, getMatchDetail, listMatches } from '../services/matchService.js';
import { getUserPredictions, submitPrediction } from '../services/predictionService.js';
import { getMatchLeaderboard } from '../services/leaderboardService.js';
import { badRequest, notFound, tooManyRequests } from '../utils/errors.js';

const MATCH_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

const predictionSchema = z.object({
  innings: z.coerce.number().int().min(1).max(2),
  over: z.coerce.number().int().min(1).max(50),
  bucket: z.enum(PREDICTION_BUCKETS, {
    errorMap: () => ({ message: 'bucket must be one of "0-5", "6-10", or "11+"' })
  })
});

const chatSchema = z.object({
  text: z.string().trim().min(1, 'Message text is required').max(500, 'Message too long (max 500 chars)')
});

const askSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, 'Please provide a question')
    .max(400, 'Question too long (max 400 chars)')
});

const simulateSchema = z
  .object({
    action: z.enum(['ball', 'start', 'pause', 'reset']).default('ball'),
    count: z.coerce.number().int().min(1).max(20).default(1),
    intervalMs: z.coerce.number().int().min(500).max(3000).optional(),
    delivery: z
      .object({
        runsOffBat: z.coerce.number().int().min(0).max(6).optional(),
        runs: z.coerce.number().int().min(0).max(6).optional(),
        extrasType: z.enum(['none', 'wide', 'noBall', 'bye', 'legBye']).optional(),
        extras: z.enum(['none', 'wide', 'noBall', 'bye', 'legBye']).optional(),
        extrasRuns: z.coerce.number().int().min(0).max(5).optional(),
        isWicket: z.boolean().optional(),
        wicketType: z.enum(['bowled', 'caught', 'lbw', 'runOut', 'stumped']).optional()
      })
      .optional()
  })
  .default({ action: 'ball', count: 1 });

export function createMatchesRouter({
  env,
  auth,
  simulator,
  coordinator,
  chatService,
  askService,
  askRateLimiter
}) {
  const router = Router();

  // Reject malformed or injection-like match IDs before querying MongoDB
  router.param('id', (_req, _res, next, id) => {
    if (!MATCH_ID_PATTERN.test(String(id || ''))) {
      return next(badRequest('Invalid match ID format'));
    }
    return next();
  });

  // GET /api/matches
  router.get(
    '/',
    asyncHandler(async (_req, res) => {
      const matches = await listMatches();
      return res.status(200).json({ matches });
    })
  );

  // GET /api/matches/:id
  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const match = await getMatchDetail(req.params.id);
      return res.status(200).json({ match });
    })
  );

  // GET /api/matches/:id/balls?since=<seq>
  router.get(
    '/:id/balls',
    asyncHandler(async (req, res) => {
      const rawSince = req.query.since;
      const since = rawSince === undefined ? 0 : Number.parseInt(String(rawSince), 10);
      const balls = await getBallsSince(
        req.params.id,
        Number.isFinite(since) ? since : 0,
        req.query.limit
      );
      return res.status(200).json({ balls });
    })
  );

  // POST /api/matches/:id/predictions
  router.post(
    '/:id/predictions',
    auth.requireAuth,
    validateBody(predictionSchema),
    asyncHandler(async (req, res) => {
      const prediction = await submitPrediction({
        matchId: req.params.id,
        user: req.user,
        coordinator,
        ...req.validatedBody
      });
      return res.status(201).json({ prediction });
    })
  );

  // GET /api/matches/:id/predictions/me
  router.get(
    '/:id/predictions/me',
    auth.requireAuth,
    asyncHandler(async (req, res) => {
      const predictions = await getUserPredictions(req.params.id, req.user.id);
      return res.status(200).json({ predictions });
    })
  );

  // GET /api/matches/:id/leaderboard
  router.get(
    '/:id/leaderboard',
    asyncHandler(async (req, res) => {
      const leaderboard = await getMatchLeaderboard(req.params.id);
      return res.status(200).json({ leaderboard });
    })
  );

  // GET /api/matches/:id/chat
  router.get(
    '/:id/chat',
    asyncHandler(async (req, res) => {
      const messages = await chatService.getRecentMessages(req.params.id, req.query.limit);
      return res.status(200).json({ messages });
    })
  );

  // POST /api/matches/:id/chat
  router.post(
    '/:id/chat',
    auth.requireAuth,
    validateBody(chatSchema),
    asyncHandler(async (req, res) => {
      const message = await chatService.postMessage({
        matchId: req.params.id,
        user: req.user,
        text: req.validatedBody.text
      });
      return res.status(201).json({ message });
    })
  );

  // POST /api/matches/:id/ask
  router.post(
    '/:id/ask',
    auth.optionalAuth,
    validateBody(askSchema),
    asyncHandler(async (req, res) => {
      if (askRateLimiter) {
        const key = req.user?.id || req.ip || 'anon';
        const limit = await askRateLimiter.consume(key);
        if (!limit.allowed) {
          throw tooManyRequests('Too many AI questions. Please wait a moment.', limit.retryAfterSec);
        }
      }
      const result = await askService.askMatch({
        matchId: req.params.id,
        question: req.validatedBody.question
      });
      return res.status(200).json({ answer: result.answer, source: result.source });
    })
  );

  // POST /api/matches/:id/simulate (ADMIN ONLY)
  router.post(
    '/:id/simulate',
    auth.requireAuth,
    auth.requireRole('admin'),
    validateBody(simulateSchema),
    asyncHandler(async (req, res) => {
      const matchId = req.params.id;
      const { action, count, intervalMs, delivery } = req.validatedBody;

      if (action === 'start') {
        const match = await Match.findOne({ matchId });
        if (!match) throw notFound(`Match "${matchId}" not found`);
        const started = simulator.start(matchId, intervalMs || env.simulatorIntervalMs);
        return res.status(200).json({ status: 'running', started, matchId });
      }

      if (action === 'pause') {
        const match = await Match.findOne({ matchId });
        if (!match) throw notFound(`Match "${matchId}" not found`);
        const paused = simulator.pause(matchId);
        return res.status(200).json({ status: 'paused', paused, matchId });
      }

      if (action === 'reset') {
        const existing = await Match.findOne({ matchId });
        if (!existing) throw notFound(`Match "${matchId}" not found`);
        // Preserve strictly increasing lastSeq & bump cycleNumber even on admin reset!
        const fresh = createInitialMatchData({
          matchId,
          title: existing.title,
          venue: existing.venue,
          oversPerInnings: existing.oversPerInnings,
          cycleNumber: (existing.cycleNumber || 1) + 1,
          lastSeq: existing.lastSeq || 0,
          intervalMs: existing.simulatorConfig?.intervalMs || env.simulatorIntervalMs
        });
        const updated = await Match.findOneAndUpdate(
          { matchId },
          { $set: fresh },
          { new: true }
        );
        return res.status(200).json({ status: 'reset', match: updated });
      }

      // action === 'ball'
      const generatedBalls = [];
      let latestMatch = null;
      for (let i = 0; i < count; i += 1) {
        const step = await simulator.stepBall(matchId, delivery || null);
        if (!step) throw notFound(`Match "${matchId}" not found`);
        generatedBalls.push(step.ball);
        latestMatch = step.match;
      }

      return res.status(200).json({
        match: latestMatch,
        balls: generatedBalls
      });
    })
  );

  return router;
}
