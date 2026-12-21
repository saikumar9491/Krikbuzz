/**
 * Lightweight structured HTTP request logger.
 * Deliberately excludes headers, cookies, tokens, and bodies so secrets are never logged.
 * Silenced in test mode to keep test output concise.
 */
export function createRequestLogger({ enabled = true } = {}) {
  return (req, res, next) => {
    if (!enabled) return next();

    const start = performance.now();
    res.on('finish', () => {
      const durationMs = (performance.now() - start).toFixed(1);
      const line = JSON.stringify({
        ts: new Date().toISOString(),
        level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
        method: req.method,
        path: req.originalUrl.split('?')[0],
        status: res.statusCode,
        durationMs: Number(durationMs)
      });
      console.log(line);
    });

    return next();
  };
}
