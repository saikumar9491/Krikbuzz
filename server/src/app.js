import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createAuthMiddleware } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createRequestLogger } from './middleware/requestLogger.js';
import { createHealthRouter } from './routes/health.js';
import { createAuthRouter } from './routes/auth.js';
import { createMatchesRouter } from './routes/matches.js';

export function createApp({
  env,
  simulator,
  coordinator,
  chatService,
  askService,
  askRateLimiter,
  wsHubRef
}) {
  const app = express();
  const auth = createAuthMiddleware(env);

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (env.corsOrigin.includes('*') || env.corsOrigin.includes(origin)) {
          return cb(null, true);
        }
        return cb(null, false);
      },
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
    })
  );

  app.use(express.json({ limit: '64kb' }));
  app.use(createRequestLogger({ enabled: env.nodeEnv !== 'test' && !env.isTest }));

  // Public lightweight health check for Render & external cron wake-up (no auth, no DB)
  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: Math.round(process.uptime() * 1000) / 1000
    });
  });

  // Required exact contract: GET /api/health -> { "status": "ok" }
  app.use('/api/health', createHealthRouter());

  // Optional diagnostics endpoint (kept separate from /api/health contract)
  app.get('/api/meta', (_req, res) => {
    res.status(200).json({
      service: 'krikbuzz-live',
      instanceId: env.instanceId,
      ws: wsHubRef?.current ? wsHubRef.current.getStats() : { totalConnections: 0, byMatch: {} }
    });
  });

  app.use('/api/auth', createAuthRouter({ env, auth }));
  app.use(
    '/api/matches',
    createMatchesRouter({
      env,
      auth,
      simulator,
      coordinator,
      chatService,
      askService,
      askRateLimiter
    })
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
