import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('Health endpoints', () => {
  const app = createApp({
    env: {
      nodeEnv: 'test',
      isTest: true,
      corsOrigin: ['http://localhost:5173'],
      jwtSecret: 'test-secret-key-at-least-32-characters-long',
      instanceId: 'health-test'
    },
    simulator: {},
    coordinator: {},
    chatService: {},
    askService: {},
    askRateLimiter: (_req, _res, next) => next(),
    wsHubRef: { current: null }
  });

  it('GET /health returns 200 with status, timestamp, and uptime without auth or DB', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.timestamp).toBe('string');
    expect(Number.isNaN(Date.parse(res.body.timestamp))).toBe(false);
    expect(typeof res.body.uptime).toBe('number');
    expect(res.body.uptime).toBeGreaterThanOrEqual(0);
  });

  it('GET /api/health preserves exact { status: "ok" } contract', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
