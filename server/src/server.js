import http from 'http';
import { getEnv, validateProdEnv } from './config/env.js';
import { connectDB, disconnectDB, ensureIndexes } from './config/db.js';
import { createRedisClients } from './config/redis.js';
import * as models from './models/index.js';
import { createAIProvider } from './ai/aiProvider.js';
import { createModerationService } from './ai/moderationService.js';
import { createCommentaryService } from './ai/commentaryService.js';
import { createAskService } from './ai/askService.js';
import { createSummaryService } from './ai/summaryService.js';
import { createSlidingWindowLimiter } from './middleware/rateLimit.js';
import { createChatService } from './services/chatService.js';
import { settleCompletedOver } from './services/predictionService.js';
import { createMatchSimulator, ensureDemoMatch } from './simulator/matchSimulator.js';
import { createMatchCoordinator } from './utils/matchCoordinator.js';
import { createWsHub } from './ws/wsHub.js';
import { createApp } from './app.js';

export async function createServerInstance(overrides = {}) {
  const env = { ...getEnv(), ...overrides };
  const redis = createRedisClients(env.redisUrl);
  const matchCoordinator = createMatchCoordinator({ redisClient: redis.client });
  const aiProvider =
    overrides.aiProvider && typeof overrides.aiProvider === 'object'
      ? overrides.aiProvider
      : createAIProvider(env);
  const wsHubRef = { current: null };

  const commentaryService = createCommentaryService({
    aiProvider,
    enabled: env.aiCommentaryEnabled,
    maxRetries: env.aiMaxRetries ?? 2,
    maxPerMinute: env.aiCommentaryMaxPerMin ?? 0,
    onCommentaryReady: ({ matchId, seq, commentary }) => {
      wsHubRef.current?.broadcast(matchId, {
        type: 'commentary',
        matchId,
        seq,
        commentary
      });
    }
  });

  const summaryService = createSummaryService({
    aiProvider,
    onSummaryReady: ({ matchId, cycleNumber, innings, summary }) => {
      wsHubRef.current?.broadcast(matchId, {
        type: 'innings_summary',
        matchId,
        cycleNumber,
        innings,
        summary
      });
    }
  });

  const moderationService = createModerationService({
    aiProvider,
    enabled: env.aiModerationEnabled
  });

  const chatRateLimiter = createSlidingWindowLimiter({
    max: env.chatRateLimitMax,
    windowMs: env.chatRateLimitWindowMs,
    redisClient: redis.client,
    prefix: 'krikbuzz:chat'
  });

  const askRateLimiter = createSlidingWindowLimiter({
    max: 20,
    windowMs: 60000,
    redisClient: redis.client,
    prefix: 'krikbuzz:ask'
  });

  const chatService = createChatService({
    rateLimiter: chatRateLimiter,
    moderationService,
    onMessageCreated: ({ matchId, message }) => {
      wsHubRef.current?.broadcast(matchId, {
        type: 'chat',
        matchId,
        message
      });
    }
  });

  const askService = createAskService({ aiProvider });

  const simulator = createMatchSimulator({
    env,
    coordinator: matchCoordinator,
    onBallPersisted: ({ matchId, ball, match, predictionWindow, overJustLocked }) => {
      // Broadcast immediately after MongoDB commit — AI never blocks the live feed
      const activeInnings =
        match.inningsData?.find((i) => i.innings === ball.innings) || null;
      wsHubRef.current?.broadcastBall({
        matchId,
        ball,
        scorecard: match.scorecard,
        predictionWindow,
        activeInnings
      });

      if (overJustLocked) {
        wsHubRef.current?.broadcast(matchId, {
          type: 'prediction_locked',
          matchId,
          cycleNumber: ball.cycleNumber,
          innings: ball.innings,
          over: ball.over
        });
        if (predictionWindow.openOver <= predictionWindow.oversPerInnings) {
          wsHubRef.current?.broadcast(matchId, {
            type: 'prediction_open',
            matchId,
            cycleNumber: predictionWindow.cycleNumber,
            innings: predictionWindow.innings,
            over: predictionWindow.openOver
          });
        }
      }

      commentaryService.enqueueBallCommentary(matchId, ball);
    },
    onOverCompleted: async ({ matchId, overSummary }) => {
      const settled = await settleCompletedOver({
        matchId,
        cycleNumber: overSummary.cycleNumber,
        innings: overSummary.innings,
        over: overSummary.over,
        runs: overSummary.runs,
        bucket: overSummary.bucket,
        legalBalls: overSummary.legalBalls,
        coordinator: matchCoordinator
      });

      if (settled.results?.length > 0) {
        wsHubRef.current?.broadcast(matchId, {
          type: 'prediction_result',
          matchId,
          cycleNumber: overSummary.cycleNumber,
          innings: overSummary.innings,
          over: overSummary.over,
          status: settled.voided ? 'void' : 'scored',
          actualRuns: overSummary.runs,
          actualBucket: overSummary.bucket,
          results: settled.results
        });
      }

      if (settled.leaderboard) {
        wsHubRef.current?.broadcast(matchId, {
          type: 'leaderboard',
          matchId,
          cycleNumber: overSummary.cycleNumber,
          innings: overSummary.innings,
          over: overSummary.over,
          actualRuns: overSummary.runs,
          actualBucket: overSummary.bucket,
          leaderboard: settled.leaderboard
        });
      }
    },
    onInningsEnded: async ({ matchId, cycleNumber, innings, inningsSnapshot }) => {
      await summaryService.generateAndPersist({
        matchId,
        cycleNumber,
        innings,
        inningsSnapshot
      });
    }
  });

  const app = createApp({
    env,
    simulator,
    coordinator: matchCoordinator,
    chatService,
    askService,
    askRateLimiter,
    wsHubRef
  });

  const server = http.createServer(app);
  const wsHub = createWsHub({ server, env, redis });
  wsHubRef.current = wsHub;

  return {
    env,
    app,
    server,
    wsHub,
    simulator,
    coordinator: matchCoordinator,
    redis,
    aiProvider,
    commentaryService,
    chatRateLimiter,
    askRateLimiter
  };
}

async function main() {
  const env = getEnv();
  validateProdEnv(env);

  await connectDB(env.mongoUri);

  const instance = await createServerInstance(env);

  // Bind Render's assigned PORT immediately so /health responds right away
  await new Promise((resolve) => {
    instance.server.listen(env.port, env.host, () => {
      console.log(
        `[krikbuzz-live] ${env.instanceId} listening on http://${env.host}:${env.port} (AI: ${instance.aiProvider.name}, Redis: ${instance.redis.enabled})`
      );
      resolve();
    });
  });

  // Ensure indexes without blocking HTTP port binding
  ensureIndexes(models).catch((err) => {
    console.warn('[krikbuzz-live] background index sync warning:', err?.message || err);
  });

  await ensureDemoMatch(env);

  if (env.simulatorAutostart) {
    instance.simulator.start(env.demoMatchId, env.simulatorIntervalMs);
    console.log(
      `[simulator] demo match "${env.demoMatchId}" started (interval: ${env.simulatorIntervalMs}ms)`
    );
    // Recover any pending commentary jobs from before server restart (non-blocking)
    instance.commentaryService?.recoverPendingJobs(env.demoMatchId).catch(() => {});
  }

  const shutdown = async (signal) => {
    console.log(`[krikbuzz-live] ${signal} received, shutting down gracefully...`);
    instance.simulator.stopAll();
    await instance.wsHub.close();
    await new Promise((resolve) => instance.server.close(() => resolve()));
    await instance.redis.close();
    await disconnectDB();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

// Only auto-start when executed directly (not when imported by Vitest/Supertest)
const isDirectRun =
  process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/src/server.js');
if (isDirectRun) {
  main().catch((err) => {
    console.error('[krikbuzz-live] fatal startup error:', err);
    process.exit(1);
  });
}
