import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function validateBody(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message
      }));
      return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', issues));
    }
    req.validatedBody = parsed.data;
    return next();
  };
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: err.issues
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      error: 'Duplicate resource',
      code: 'DUPLICATE_KEY'
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      error: 'Invalid identifier format',
      code: 'INVALID_ID'
    });
  }

  if (err?.retryAfterSec) {
    res.set('Retry-After', String(err.retryAfterSec));
  }

  const statusCode = err?.statusCode || 500;
  const payload = {
    error: statusCode >= 500 ? 'Internal server error' : err.message,
    code: err?.code || 'INTERNAL_ERROR'
  };

  if (err?.details !== undefined && statusCode < 500) {
    payload.details = err.details;
  }

  if (statusCode >= 500) {
    console.error('[server error]', err);
  }

  return res.status(statusCode).json(payload);
}

export function notFoundHandler(req, res) {
  return res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND'
  });
}
