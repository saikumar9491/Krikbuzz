import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const parseBool = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  return ['true', '1', 'yes'].includes(String(value).toLowerCase());
};

const parseIntSafe = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export function getEnv() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  return {
    nodeEnv,
    isProd: nodeEnv === 'production',
    isTest: nodeEnv === 'test',
    port: parseIntSafe(process.env.PORT, 4000),
    host: process.env.HOST || '0.0.0.0',
    mongoUri: process.env.MONGODB_URI || '',
    jwtSecret: process.env.JWT_SECRET || (nodeEnv === 'production' ? '' : 'dev-insecure-change-me-krikbuzz-live-secret'),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    bcryptRounds: parseIntSafe(process.env.BCRYPT_SALT_ROUNDS, nodeEnv === 'test' ? 4 : 10),
    corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:5173')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    demoMatchId: process.env.DEMO_MATCH_ID || 'demo',
    simulatorAutostart: parseBool(process.env.SIMULATOR_AUTOSTART, nodeEnv !== 'test'),
    simulatorIntervalMs: Math.min(parseIntSafe(process.env.SIMULATOR_INTERVAL_MS, 2500), 3000),
    demoOversPerInnings: parseIntSafe(process.env.DEMO_OVERS_PER_INNINGS, 20),
    aiProvider: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    aiTimeoutMs: parseIntSafe(process.env.AI_TIMEOUT_MS, 6000),
    aiMaxRetries:
      process.env.AI_MAX_RETRIES !== undefined && Number.isFinite(Number.parseInt(process.env.AI_MAX_RETRIES, 10))
        ? Math.max(0, Math.min(Number.parseInt(process.env.AI_MAX_RETRIES, 10), 5))
        : 2,
    aiCommentaryMaxPerMin:
      process.env.AI_COMMENTARY_MAX_PER_MIN !== undefined &&
      Number.isFinite(Number.parseInt(process.env.AI_COMMENTARY_MAX_PER_MIN, 10))
        ? Math.max(0, Number.parseInt(process.env.AI_COMMENTARY_MAX_PER_MIN, 10))
        : 10,
    aiCommentaryEnabled: parseBool(process.env.AI_COMMENTARY_ENABLED, true),
    aiModerationEnabled: parseBool(process.env.AI_MODERATION_ENABLED, true),
    chatRateLimitMax: parseIntSafe(process.env.CHAT_RATE_LIMIT_MAX, 5),
    chatRateLimitWindowMs: parseIntSafe(process.env.CHAT_RATE_LIMIT_WINDOW_MS, 10000),
    redisUrl: process.env.REDIS_URL || '',
    instanceId: process.env.INSTANCE_ID || `instance-${process.pid}`,
    adminEmail: process.env.ADMIN_EMAIL || 'admin@krikbuzz.live',
    adminPassword: process.env.ADMIN_PASSWORD || '',
    adminName: process.env.ADMIN_NAME || 'Krikbuzz Admin'
  };
}

export function validateProdEnv(env) {
  const missing = [];
  if (!env.mongoUri) missing.push('MONGODB_URI');
  if (env.isProd && (!env.jwtSecret || env.jwtSecret.length < 32)) {
    missing.push('JWT_SECRET (min 32 chars in production)');
  }
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}
