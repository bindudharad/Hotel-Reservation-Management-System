/**
 * Authentication, RBAC, CSRF Protection & Login Rate-Limiting Middleware
 *
 * - Authenticates requests strictly via signed HTTP-only cookie (`gs_token`)
 * - Validates CSRF tokens (`X-CSRF-Token` header vs session & `gs_csrf` cookie) on
 *   state-changing requests
 * - Enforces sliding-window rate limiting on authentication endpoints
 */
const crypto = require('crypto');
const { verifySessionToken } = require('../services/authService');

const SESSION_COOKIE_NAME = 'gs_token';
const CSRF_COOKIE_NAME = 'gs_csrf';
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const loginAttempts = new Map();

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) return;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  });
  return out;
}

function extractTokenFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function requireAuth(req, res, next) {
  const token = extractTokenFromRequest(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please sign in to continue.'
    });
  }

  const check = verifySessionToken(token);
  if (!check.valid) {
    const message =
      check.reason === 'expired'
        ? 'Session expired. Please sign in again.'
        : 'Invalid or logged-out session. Please sign in again.';
    return res.status(401).json({ success: false, message });
  }

  req.user = check.user;
  req.authToken = token;
  req.csrfToken = check.csrfToken;
  next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.'
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. ${allowedRoles.join(' or ')} role required.`
      });
    }
    next();
  };
}

function isAllowedOriginHeader(originHeader, req) {
  if (!originHeader) return true;
  const allowedPattern = process.env.CORS_ORIGIN
    ? null
    : /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
  if (process.env.CORS_ORIGIN) {
    return originHeader === process.env.CORS_ORIGIN;
  }
  if (allowedPattern.test(originHeader)) return true;
  const host = req.headers.host;
  return Boolean(host && (originHeader === `http://${host}` || originHeader === `https://${host}`));
}

function timingSafeMatch(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function requireCsrf(req, res, next) {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  const origin = req.headers.origin;
  if (origin && !isAllowedOriginHeader(origin, req)) {
    return res.status(403).json({
      success: false,
      message: 'Cross-origin state-changing request rejected.'
    });
  }

  if (!req.user || !req.csrfToken) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.'
    });
  }

  const headerToken = String(req.headers['x-csrf-token'] || '').trim();
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = String(cookies[CSRF_COOKIE_NAME] || '').trim();

  if (!timingSafeMatch(headerToken, req.csrfToken) || !timingSafeMatch(cookieToken, req.csrfToken)) {
    return res.status(403).json({
      success: false,
      message: 'Invalid or missing CSRF token.'
    });
  }

  next();
}

function getClientIp(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function loginRateLimiter(req, res, next) {
  const maxAttempts = Number(process.env.LOGIN_RATE_LIMIT_MAX || 12);
  const ip = getClientIp(req);
  const now = Date.now();
  const entry = loginAttempts.get(ip);

  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return next();
  }

  entry.count += 1;
  if (entry.count > maxAttempts) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    return res.status(429).json({
      success: false,
      message: 'Too many authentication attempts. Please wait a few minutes before trying again.'
    });
  }
  next();
}

function clearRateLimitForIp(req) {
  loginAttempts.delete(getClientIp(req));
}

function resetRateLimits() {
  loginAttempts.clear();
}

module.exports = {
  SESSION_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  parseCookies,
  extractTokenFromRequest,
  requireAuth,
  requireRole,
  requireCsrf,
  loginRateLimiter,
  clearRateLimitForIp,
  resetRateLimits
};
