/**
 * Persistent MySQL Authentication & Server-Side Session Service
 *
 * - Authenticates OWNER and CUSTOMER accounts strictly against MySQL `app_users`
 *   joined with `Customer` (zero in-memory user registries or hardcoded passwords).
 * - Uses bcryptjs (10 salt rounds) for password hashing and constant-time comparison.
 * - Issues HMAC-SHA256 signed session tokens backed by an active server-side session
 *   registry with CSRF tokens, strict TTL expiration, and immediate logout revocation.
 * - Never returns `password_hash` in any response or sanitized user object.
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { isValidEmail, isValidPhone } = require('../utils/validators');

const BCRYPT_ROUNDS = 10;
const DEFAULT_SESSION_TTL_MS = Number(process.env.SESSION_TTL_MS || 2 * 60 * 60 * 1000); // 2 hours
const TOKEN_SECRET = process.env.AUTH_SECRET || crypto.randomBytes(32).toString('hex');

// Active server-side sessions: jti -> { jti, sub, user_id, role, email, name, phone, customer_id, csrfToken, iat, exp }
const activeSessions = new Map();

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function signPayload(payloadB64) {
  return base64UrlEncode(
    crypto.createHmac('sha256', TOKEN_SECRET).update(payloadB64).digest()
  );
}

function sanitizeUser(user) {
  const userId = user.user_id ?? user.id ?? null;
  return {
    user_id: userId,
    id: userId,
    role: user.role,
    name: user.name,
    email: user.email,
    phone: user.phone || null,
    customer_id: user.customer_id ?? null
  };
}

function createSessionToken(user, ttlMs = DEFAULT_SESSION_TTL_MS) {
  const now = Date.now();
  const safeTtl = Number.isFinite(Number(ttlMs)) && Number(ttlMs) > 0 ? Number(ttlMs) : DEFAULT_SESSION_TTL_MS;
  const jti = crypto.randomUUID();
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const sanitized = sanitizeUser(user);

  const sessionRecord = {
    jti,
    sub: sanitized.user_id,
    user_id: sanitized.user_id,
    role: sanitized.role,
    email: sanitized.email,
    name: sanitized.name,
    phone: sanitized.phone,
    customer_id: sanitized.customer_id,
    csrfToken,
    iat: now,
    exp: now + safeTtl
  };

  const payloadB64 = base64UrlEncode(JSON.stringify({
    jti,
    sub: sessionRecord.sub,
    role: sessionRecord.role,
    iat: now,
    exp: sessionRecord.exp
  }));
  const signature = signPayload(payloadB64);
  activeSessions.set(jti, sessionRecord);

  return {
    token: `${payloadB64}.${signature}`,
    csrfToken,
    expiresAt: new Date(sessionRecord.exp).toISOString(),
    user: sanitized
  };
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'missing_token' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, reason: 'malformed_token' };
  }
  const [payloadB64, providedSig] = parts;
  const expectedSig = signPayload(payloadB64);

  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return { valid: false, reason: 'invalid_signature' };
  }

  let payload;
  try {
    payload = JSON.parse(base64UrlDecode(payloadB64));
  } catch {
    return { valid: false, reason: 'invalid_payload' };
  }

  if (!payload || !payload.jti || !payload.exp) {
    return { valid: false, reason: 'invalid_payload' };
  }

  if (Date.now() > Number(payload.exp)) {
    activeSessions.delete(payload.jti);
    return { valid: false, reason: 'expired' };
  }

  const stored = activeSessions.get(payload.jti);
  if (!stored) {
    return { valid: false, reason: 'revoked' };
  }
  if (Date.now() > Number(stored.exp)) {
    activeSessions.delete(payload.jti);
    return { valid: false, reason: 'expired' };
  }

  return {
    valid: true,
    jti: payload.jti,
    csrfToken: stored.csrfToken,
    user: sanitizeUser(stored)
  };
}

function revokeSession(token) {
  const verified = verifySessionToken(token);
  if (verified.valid && verified.jti) {
    activeSessions.delete(verified.jti);
    return true;
  }
  if (token && typeof token === 'string' && token.includes('.')) {
    try {
      const [payloadB64, sig] = token.split('.');
      const expected = signPayload(payloadB64);
      const a = Buffer.from(sig);
      const b = Buffer.from(expected);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        const parsed = JSON.parse(base64UrlDecode(payloadB64));
        if (parsed?.jti) activeSessions.delete(parsed.jti);
      }
    } catch {
      // ignore malformed token on logout
    }
  }
  return false;
}

async function authenticateUser({ email, password, expectedRole }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!isValidEmail(normalizedEmail) || typeof password !== 'string' || password.length === 0) {
    const err = new Error('Valid email and password are required.');
    err.status = 400;
    throw err;
  }

  const [rows] = await pool.query(
    `SELECT u.user_id, u.email, u.password_hash, u.role, u.customer_id,
            c.name AS customer_name, c.phone AS customer_phone
     FROM app_users u
     LEFT JOIN Customer c ON u.customer_id = c.customer_id
     WHERE LOWER(u.email) = ?
     LIMIT 1`,
    [normalizedEmail]
  );

  if (rows.length === 0) {
    const err = new Error('Invalid email or password.');
    err.status = 401;
    throw err;
  }

  const dbUser = rows[0];
  const match = await bcrypt.compare(password, dbUser.password_hash);
  if (!match) {
    const err = new Error('Invalid email or password.');
    err.status = 401;
    throw err;
  }

  if (expectedRole && dbUser.role !== expectedRole) {
    const err = new Error(`This account does not have ${expectedRole} access.`);
    err.status = 403;
    throw err;
  }

  if (dbUser.role === 'CUSTOMER' && !dbUser.customer_id) {
    const err = new Error('No customer profile linked to this account.');
    err.status = 403;
    throw err;
  }

  return createSessionToken({
    user_id: Number(dbUser.user_id),
    role: dbUser.role,
    email: String(dbUser.email).toLowerCase(),
    name: dbUser.customer_name || (dbUser.role === 'OWNER' ? 'GrandStay Owner' : 'Guest'),
    phone: dbUser.customer_phone || null,
    customer_id: dbUser.customer_id !== null && dbUser.customer_id !== undefined ? Number(dbUser.customer_id) : null
  });
}

async function registerCustomer({ name, phone, email, password }) {
  const cleanName = String(name || '').trim();
  const cleanPhone = String(phone || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (cleanName.length < 2 || cleanName.length > 100) {
    const err = new Error('Full name must be between 2 and 100 characters.');
    err.status = 400;
    throw err;
  }
  if (!isValidPhone(cleanPhone)) {
    const err = new Error('Valid phone number (7–15 digits) is required.');
    err.status = 400;
    throw err;
  }
  if (!isValidEmail(cleanEmail) || cleanEmail.length > 100) {
    const err = new Error('Valid email address (max 100 chars) is required.');
    err.status = 400;
    throw err;
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
    const err = new Error('Password must be between 6 and 128 characters.');
    err.status = 400;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [existingUsers] = await conn.query(
      'SELECT user_id FROM app_users WHERE LOWER(email) = ? LIMIT 1',
      [cleanEmail]
    );
    if (existingUsers.length > 0) {
      await conn.rollback();
      const err = new Error('An account with this email already exists.');
      err.status = 409;
      throw err;
    }

    const [existingCustomers] = await conn.query(
      'SELECT customer_id, email, phone FROM Customer WHERE LOWER(email) = ? OR phone = ? LIMIT 1',
      [cleanEmail, cleanPhone]
    );
    if (existingCustomers.length > 0) {
      await conn.rollback();
      const sameEmail = String(existingCustomers[0].email || '').toLowerCase() === cleanEmail;
      const err = new Error(
        sameEmail
          ? 'An account or guest profile with this email already exists.'
          : 'Another customer already uses this phone number.'
      );
      err.status = 409;
      throw err;
    }

    const [custInsert] = await conn.query(
      'INSERT INTO Customer (name, phone, email) VALUES (?, ?, ?)',
      [cleanName, cleanPhone, cleanEmail]
    );
    const customerId = Number(custInsert.insertId);

    // Always force role = 'CUSTOMER' regardless of client payload
    const [userInsert] = await conn.query(
      "INSERT INTO app_users (email, password_hash, role, customer_id) VALUES (?, ?, 'CUSTOMER', ?)",
      [cleanEmail, passwordHash, customerId]
    );

    await conn.commit();

    return createSessionToken({
      user_id: Number(userInsert.insertId),
      role: 'CUSTOMER',
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      customer_id: customerId
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) {
        // ignore rollback error
      }
    }
    if (err.code === 'ER_DUP_ENTRY') {
      const dupErr = new Error('An account or guest profile with that email or phone number already exists.');
      dupErr.status = 409;
      throw dupErr;
    }
    throw err;
  } finally {
    if (conn) conn.release();
  }
}

function updateRegisteredUserProfile(email, { name, phone }) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return;
  for (const sess of activeSessions.values()) {
    if (String(sess.email || '').toLowerCase() === normalized) {
      if (name) sess.name = name;
      if (phone) sess.phone = phone;
    }
  }
}

function clearAllSessions() {
  activeSessions.clear();
}

module.exports = {
  DEFAULT_SESSION_TTL_MS,
  activeSessions,
  createSessionToken,
  verifySessionToken,
  revokeSession,
  authenticateUser,
  registerCustomer,
  updateRegisteredUserProfile,
  clearAllSessions
};
