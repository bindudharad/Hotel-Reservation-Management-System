/**
 * Authentication Controller
 * Handles Owner/Customer Login, Customer Registration, Logout, and Current Session Info.
 *
 * - Uses HTTP-only `gs_token` cookie for session authentication (never sent in JSON body)
 * - Issues `gs_csrf` cookie + CSRF token for double-submit header validation
 * - Never exposes password hashes or hardcoded credentials
 */
const {
  DEFAULT_SESSION_TTL_MS,
  authenticateUser,
  registerCustomer,
  verifySessionToken,
  revokeSession
} = require('../services/authService');
const {
  SESSION_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  extractTokenFromRequest,
  clearRateLimitForIp
} = require('../middleware/authMiddleware');

function isSecureCookieContext(req) {
  return (
    process.env.NODE_ENV === 'production' ||
    Boolean(req.secure) ||
    req.headers['x-forwarded-proto'] === 'https'
  );
}

function setSessionCookies(req, res, { token, csrfToken }) {
  const secure = isSecureCookieContext(req);
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: DEFAULT_SESSION_TTL_MS
  });
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: DEFAULT_SESSION_TTL_MS
  });
}

function clearSessionCookies(req, res) {
  const secure = isSecureCookieContext(req);
  res.clearCookie(SESSION_COOKIE_NAME, { httpOnly: true, sameSite: 'lax', secure, path: '/' });
  res.clearCookie(CSRF_COOKIE_NAME, { httpOnly: false, sameSite: 'lax', secure, path: '/' });
}

async function login(req, res, next) {
  try {
    const { email, password, role } = req.body || {};
    const expectedRole = role ? String(role).toUpperCase() : undefined;
    if (expectedRole && !['OWNER', 'CUSTOMER'].includes(expectedRole)) {
      return res.status(400).json({ success: false, message: 'Invalid login role.' });
    }

    const session = await authenticateUser({ email, password, expectedRole });
    clearRateLimitForIp(req);
    setSessionCookies(req, res, session);

    res.json({
      success: true,
      message: `Signed in as ${session.user.role}.`,
      data: {
        user: session.user,
        csrfToken: session.csrfToken,
        expiresAt: session.expiresAt
      }
    });
  } catch (err) {
    next(err);
  }
}

async function register(req, res, next) {
  try {
    const { name, phone, email, password } = req.body || {};
    const session = await registerCustomer({ name, phone, email, password });
    clearRateLimitForIp(req);
    setSessionCookies(req, res, session);

    res.status(201).json({
      success: true,
      message: 'Guest account created successfully.',
      data: {
        user: session.user,
        csrfToken: session.csrfToken,
        expiresAt: session.expiresAt
      }
    });
  } catch (err) {
    next(err);
  }
}

function logout(req, res) {
  const token = extractTokenFromRequest(req);
  if (token) {
    const check = verifySessionToken(token);
    if (check.valid && check.csrfToken) {
      const headerCsrf = String(req.headers['x-csrf-token'] || '').trim();
      if (!headerCsrf || headerCsrf !== check.csrfToken) {
        return res.status(403).json({
          success: false,
          message: 'Invalid or missing CSRF token.'
        });
      }
    }
    revokeSession(token);
  }
  clearSessionCookies(req, res);
  res.json({ success: true, message: 'Signed out successfully.' });
}

function getMe(req, res) {
  res.json({
    success: true,
    data: {
      user: req.user,
      csrfToken: req.csrfToken
    }
  });
}

function getDemoAutofill(req, res) {
  const isProduction = process.env.NODE_ENV === 'production';
  const host = (req.hostname || '').toLowerCase();
  const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  const isExplicitlyEnabled = process.env.DEMO_LOGIN_AUTOFILL === 'true';

  const ownerEmail = process.env.DEMO_OWNER_EMAIL || 'owner@grandstay.demo';
  const ownerPassword = process.env.DEMO_OWNER_PASSWORD || '';
  const guestEmail = process.env.DEMO_GUEST_EMAIL || 'guest@grandstay.demo';
  const guestPassword = process.env.DEMO_GUEST_PASSWORD || process.env.DEMO_CUSTOMER_PASSWORD || '';

  const enabled = Boolean(!isProduction && isLocalHost && isExplicitlyEnabled && ownerPassword && guestPassword);

  if (!enabled) {
    return res.json({
      success: true,
      data: {
        enabled: false,
        accounts: null
      }
    });
  }

  return res.json({
    success: true,
    data: {
      enabled: true,
      accounts: {
        owner: { email: ownerEmail, password: ownerPassword },
        customer: { email: guestEmail, password: guestPassword }
      }
    }
  });
}

module.exports = {
  login,
  register,
  logout,
  getMe,
  getDemoAutofill
};
