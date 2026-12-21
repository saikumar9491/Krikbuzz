import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { forbidden, unauthorized } from '../utils/errors.js';

export function signToken(user, env) {
  return jwt.sign(
    {
      sub: String(user._id || user.id),
      email: user.email,
      name: user.name,
      role: user.role
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function extractBearer(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

export function createAuthMiddleware(env) {
  async function requireAuth(req, _res, next) {
    try {
      const token = extractBearer(req);
      if (!token) return next(unauthorized('Missing Bearer token'));

      let payload;
      try {
        payload = jwt.verify(token, env.jwtSecret);
      } catch {
        return next(unauthorized('Invalid or expired token'));
      }

      const user = await User.findById(payload.sub);
      if (!user) return next(unauthorized('Account no longer exists'));

      req.user = {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role
      };
      return next();
    } catch (err) {
      return next(err);
    }
  }

  async function optionalAuth(req, _res, next) {
    try {
      const token = extractBearer(req);
      if (!token) return next();
      const payload = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(payload.sub);
      if (user) {
        req.user = {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role
        };
      }
      return next();
    } catch {
      return next();
    }
  }

  function requireRole(...allowedRoles) {
    return (req, _res, next) => {
      if (!req.user) return next(unauthorized());
      if (!allowedRoles.includes(req.user.role)) {
        return next(forbidden(`Requires role: ${allowedRoles.join(' or ')}`));
      }
      return next();
    };
  }

  return { requireAuth, optionalAuth, requireRole };
}
