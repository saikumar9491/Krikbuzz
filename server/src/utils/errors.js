export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (msg, details) => new AppError(msg, 400, 'BAD_REQUEST', details);
export const unauthorized = (msg = 'Authentication required') => new AppError(msg, 401, 'UNAUTHORIZED');
export const forbidden = (msg = 'Forbidden: insufficient role') => new AppError(msg, 403, 'FORBIDDEN');
export const notFound = (msg = 'Resource not found') => new AppError(msg, 404, 'NOT_FOUND');
export const conflict = (msg, code = 'CONFLICT') => new AppError(msg, 409, code);
export const unprocessable = (msg, code = 'MODERATION_BLOCKED', details) =>
  new AppError(msg, 422, code, details);
export const tooManyRequests = (msg, retryAfterSec = 1) => {
  const err = new AppError(msg, 429, 'RATE_LIMITED', { retryAfterSec });
  err.retryAfterSec = retryAfterSec;
  return err;
};
