import jwt from 'jsonwebtoken';
import { HttpError, unauthorized } from '../lib/errors.js';

export const COOKIE_NAME = 'bw_token';
const TTL_SECONDS = 60 * 60 * 8; // 8h session timeout

export function signToken(config, user) {
  return jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: TTL_SECONDS,
  });
}

export function setAuthCookie(res, config, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: config.cookieSecure,
    maxAge: TTL_SECONDS * 1000,
    path: '/',
  });
}

export const clearAuthCookie = (res) => res.clearCookie(COOKIE_NAME, { path: '/' });

/** Attaches req.user ({id, role}) when a valid token cookie is present; never rejects. */
export function attachUser(config) {
  return (req, _res, next) => {
    const token = req.cookies?.[COOKIE_NAME];
    if (token) {
      try {
        const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
        req.user = { id: Number(payload.sub), role: payload.role };
      } catch {
        // invalid / expired token: treat as guest
      }
    }
    next();
  };
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(unauthorized());
  next();
}

export function requireRole(role) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (req.user.role !== role) return next(new HttpError(403, 'Forbidden'));
    next();
  };
}
