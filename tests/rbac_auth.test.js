/**
 * RBAC Authentication, HTTP-Only Cookie, CSRF, Rate-Limit & Customer Isolation Tests
 * Covers:
 *   - Owner & Customer login backed by MySQL `app_users` + bcryptjs verification
 *   - HTTP-only `gs_token` cookie & `gs_csrf` cookie (never exposes token or password_hash in JSON)
 *   - Wrong password rejection (401) & role mismatch rejection (403)
 *   - Customer registration (always CUSTOMER role, bcrypt hashed, duplicate 409)
 *   - Public endpoints (/api/public/overview, /api/room-types, /api/rooms) without auth
 *   - Unauthenticated access rejection (401) on protected Owner & Customer endpoints
 *   - Owner API rejection for Customer cookies (403 Forbidden)
 *   - Customer data isolation & reservation privacy
 *   - CSRF validation (403 on missing/mismatched X-CSRF-Token)
 *   - Logout session revocation (401 after logout) & session expiration (401)
 *   - Login rate limiting (429 Too Many Requests)
 *   - Demo autofill configuration gating
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const bcrypt = require('../backend/node_modules/bcryptjs');

const { pool } = require('../backend/src/config/db');
const { createSessionToken } = require('../backend/src/services/authService');
const { resetRateLimits } = require('../backend/src/middleware/authMiddleware');
const app = require('../backend/src/app');

let server;
let baseUrl;

const OWNER_TEST_HASH = bcrypt.hashSync('TestOwner#123', 4);
const GUEST_TEST_HASH = bcrypt.hashSync('TestGuest#123', 4);

const originalQuery = pool.query.bind(pool);
const originalGetConnection = pool.getConnection.bind(pool);

function setMockPool(queryHandler, connQueryHandler) {
  pool.query = queryHandler;
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: connQueryHandler || queryHandler
  });
}

function extractCookiesFromResponse(res) {
  const rawList = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : [res.headers.get('set-cookie')].filter(Boolean);
  const map = {};
  const headerParts = [];
  for (const item of rawList) {
    const first = item.split(';')[0];
    const eq = first.indexOf('=');
    if (eq !== -1) {
      const k = first.slice(0, eq).trim();
      const v = decodeURIComponent(first.slice(eq + 1).trim());
      map[k] = v;
      headerParts.push(`${k}=${encodeURIComponent(v)}`);
    }
  }
  return { rawList, map, cookieHeader: headerParts.join('; ') };
}

function makeAuthHeaders(user) {
  const sess = createSessionToken(user);
  return {
    Cookie: `gs_token=${encodeURIComponent(sess.token)}; gs_csrf=${encodeURIComponent(sess.csrfToken)}`,
    csrfToken: sess.csrfToken,
    token: sess.token
  };
}

test.before(async () => {
  resetRateLimits();
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  resetRateLimits();
  pool.query = originalQuery;
  pool.getConnection = originalGetConnection;
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('RBAC-01: Owner login uses app_users + bcrypt, sets HttpOnly cookie, hides password_hash/token, and rejects bad role/password', async () => {
  resetRateLimits();
  setMockPool(async (sql, params = []) => {
    if (sql.includes('FROM app_users')) {
      const email = String(params[0] || '').toLowerCase();
      if (email === 'owner@grandstay.demo') {
        return [[{
          user_id: 1,
          email: 'owner@grandstay.demo',
          password_hash: OWNER_TEST_HASH,
          role: 'OWNER',
          customer_id: null,
          customer_name: null,
          customer_phone: null
        }]];
      }
      if (email === 'guest@grandstay.demo') {
        return [[{
          user_id: 2,
          email: 'guest@grandstay.demo',
          password_hash: GUEST_TEST_HASH,
          role: 'CUSTOMER',
          customer_id: 8,
          customer_name: 'Aarav Sharma',
          customer_phone: '9845000001'
        }]];
      }
      return [[]];
    }
    return [[]];
  });

  // Wrong password -> 401
  const badPwd = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner@grandstay.demo', password: 'WrongPassword!', role: 'OWNER' })
  });
  assert.equal(badPwd.status, 401);

  // Customer credentials on OWNER login tab -> 403
  const wrongRole = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'guest@grandstay.demo', password: 'TestGuest#123', role: 'OWNER' })
  });
  assert.equal(wrongRole.status, 403);

  // Valid Owner login -> 200 + HttpOnly cookie + no token/password_hash in JSON
  const ok = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner@grandstay.demo', password: 'TestOwner#123', role: 'OWNER' })
  });
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(body.data.user.role, 'OWNER');
  assert.equal('token' in body.data, false);
  assert.equal('password_hash' in body.data.user, false);

  const cookies = extractCookiesFromResponse(ok);
  assert.ok(cookies.map.gs_token);
  assert.ok(cookies.map.gs_csrf);
  assert.ok(cookies.rawList.some((c) => c.includes('gs_token=') && /HttpOnly/i.test(c) && /SameSite=Lax/i.test(c)));
});

test('RBAC-02: Customer login, registration persistence in MySQL transaction, and duplicate email guard', async () => {
  resetRateLimits();
  const registeredUsers = new Map([
    [
      'guest@grandstay.demo',
      {
        user_id: 2,
        email: 'guest@grandstay.demo',
        password_hash: GUEST_TEST_HASH,
        role: 'CUSTOMER',
        customer_id: 8,
        customer_name: 'Aarav Sharma',
        customer_phone: '9845000001'
      }
    ]
  ]);

  setMockPool(async (sql, params = []) => {
    if (sql.includes('FROM app_users u')) {
      const u = registeredUsers.get(String(params[0] || '').toLowerCase());
      return [u ? [u] : []];
    }
    if (sql.includes('FROM app_users WHERE LOWER(email)')) {
      const u = registeredUsers.get(String(params[0] || '').toLowerCase());
      return [u ? [{ user_id: u.user_id }] : []];
    }
    if (sql.includes('FROM Customer WHERE LOWER(email)')) return [[]];
    if (sql.startsWith('INSERT INTO Customer')) return [{ insertId: 25 }];
    if (sql.startsWith('INSERT INTO app_users')) {
      const [email, hash, custId] = params;
      registeredUsers.set(email, {
        user_id: 99,
        email,
        password_hash: hash,
        role: 'CUSTOMER',
        customer_id: custId,
        customer_name: 'Meera Rao',
        customer_phone: '9845099887'
      });
      return [{ insertId: 99 }];
    }
    return [[]];
  });

  // Valid Customer login
  const custLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'guest@grandstay.demo', password: 'TestGuest#123', role: 'CUSTOMER' })
  });
  assert.equal(custLogin.status, 200);
  const custBody = await custLogin.json();
  assert.equal(custBody.data.user.role, 'CUSTOMER');
  assert.equal(custBody.data.user.customer_id, 8);

  // Registration forces CUSTOMER role even if role='OWNER' is injected
  const uniqueEmail = `newguest_${Date.now()}@example.com`;
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Meera Rao',
      phone: '9845099887',
      email: uniqueEmail,
      password: 'Password@123',
      role: 'OWNER'
    })
  });
  assert.equal(regRes.status, 201);
  const regBody = await regRes.json();
  assert.equal(regBody.data.user.role, 'CUSTOMER');
  assert.equal(regBody.data.user.customer_id, 25);

  // Duplicate email registration -> 409
  const dupReg = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Meera Duplicate',
      phone: '9845099888',
      email: uniqueEmail,
      password: 'Password@123'
    })
  });
  assert.equal(dupReg.status, 409);
});

test('RBAC-03: Public room browsing works without auth while protected endpoints reject unauthenticated requests (401)', async () => {
  setMockPool(async (sql) => {
    if (sql.includes('total_floors')) return [[{ total_floors: 4 }]];
    if (sql.includes('FROM RoomType')) return [[{ type_id: 2, type_name: 'Deluxe', price_per_night: '4000.00' }]];
    return [[{ room_no: 201, type_id: 2, type_name: 'Deluxe', floor: 2, price_per_night: '4000.00', status: 'Available' }]];
  });

  const pubOverview = await fetch(`${baseUrl}/api/public/overview`);
  assert.equal(pubOverview.status, 200);

  const pubRooms = await fetch(`${baseUrl}/api/rooms?check_in=2026-12-20&check_out=2026-12-22`);
  assert.equal(pubRooms.status, 200);

  const pubTypes = await fetch(`${baseUrl}/api/room-types`);
  assert.equal(pubTypes.status, 200);

  // Protected Owner & Customer APIs must return 401 when unauthenticated
  const unauthEndpoints = [
    ['GET', '/api/auth/me'],
    ['GET', '/api/dashboard'],
    ['GET', '/api/customers'],
    ['GET', '/api/reservations'],
    ['GET', '/api/billing'],
    ['GET', '/api/reports'],
    ['GET', '/api/service-requests'],
    ['GET', '/api/db-operations/catalog'],
    ['GET', '/api/customer/dashboard'],
    ['GET', '/api/customer/reservations']
  ];

  for (const [method, endpoint] of unauthEndpoints) {
    const res = await fetch(`${baseUrl}${endpoint}`, { method });
    assert.equal(res.status, 401, `${method} ${endpoint} must require authentication`);
  }
});

test('RBAC-04: Customer cookie is rejected from ALL Owner APIs with 403 Forbidden', async () => {
  const { Cookie, csrfToken } = makeAuthHeaders({
    user_id: 2,
    role: 'CUSTOMER',
    email: 'guest@grandstay.demo',
    name: 'Aarav Sharma',
    customer_id: 1
  });

  const ownerEndpoints = [
    ['GET', '/api/dashboard'],
    ['GET', '/api/health/databases'],
    ['POST', '/api/rooms'],
    ['PUT', '/api/rooms/101'],
    ['PATCH', '/api/rooms/101/status'],
    ['PATCH', '/api/room-types/1'],
    ['GET', '/api/customers'],
    ['GET', '/api/customers/1'],
    ['POST', '/api/customers'],
    ['PUT', '/api/customers/1'],
    ['GET', '/api/reservations'],
    ['PATCH', '/api/reservations/6/check-in'],
    ['PATCH', '/api/reservations/6/check-out'],
    ['GET', '/api/billing'],
    ['GET', '/api/reports'],
    ['GET', '/api/service-requests'],
    ['POST', '/api/service-requests'],
    ['PATCH', '/api/service-requests/SR1001'],
    ['DELETE', '/api/service-requests/SR1001'],
    ['GET', '/api/db-operations/catalog'],
    ['POST', '/api/db-operations/execute']
  ];

  for (const [method, endpoint] of ownerEndpoints) {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method,
      headers: {
        Cookie,
        'X-CSRF-Token': csrfToken,
        'Content-Type': 'application/json'
      },
      body: method === 'POST' || method === 'PUT' || method === 'PATCH' ? '{}' : undefined
    });
    assert.equal(res.status, 403, `Customer must receive 403 on ${method} ${endpoint}`);
  }
});

test('RBAC-05: Customer data isolation & reservation privacy (cannot access or modify other customers)', async () => {
  const { Cookie, csrfToken } = makeAuthHeaders({
    user_id: 2,
    role: 'CUSTOMER',
    email: 'guest@grandstay.demo',
    name: 'Aarav Sharma',
    customer_id: 1
  });

  // 1. Customer #1 tries to book on behalf of Customer #2 -> 403
  const spoofBook = await fetch(`${baseUrl}/api/customer/reservations`, {
    method: 'POST',
    headers: { Cookie, 'X-CSRF-Token': csrfToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ customer_id: 2, room_no: 103, check_in: '2026-12-20', check_out: '2026-12-22' })
  });
  assert.equal(spoofBook.status, 403);

  // 2. Customer #1 books for self -> 201 and SQL uses customer_id = 1
  let capturedCustomerId = null;
  setMockPool(async (sql, params) => {
    if (sql.includes('FROM Customer')) return [[{ customer_id: 1, name: 'Aarav Sharma' }]];
    if (sql.includes('FROM Room WHERE room_no')) return [[{ room_no: 103, status: 'Available' }]];
    if (sql.includes('FROM Reservation')) return [[]];
    if (sql.startsWith('INSERT INTO Reservation')) {
      capturedCustomerId = params[0];
      return [{ insertId: 50 }];
    }
    if (sql.includes('vw_customer_bill')) {
      return [[{ res_id: 50, customer_id: 1, room_no: 103, total_bill: '5000.00', reservation_status: 'Confirmed' }]];
    }
    return [[]];
  });
  const selfBook = await fetch(`${baseUrl}/api/customer/reservations`, {
    method: 'POST',
    headers: { Cookie, 'X-CSRF-Token': csrfToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ room_no: 103, check_in: '2026-12-20', check_out: '2026-12-22' })
  });
  assert.equal(selfBook.status, 201);
  assert.equal(capturedCustomerId, 1);

  // 3. Customer #1 tries to view Customer #2's invoice -> 403
  setMockPool(async () => [[{ res_id: 2, customer_id: 2, total_bill: '16000.00' }]]);
  const otherInv = await fetch(`${baseUrl}/api/customer/invoices/2`, { headers: { Cookie } });
  assert.equal(otherInv.status, 403);

  const otherSharedBill = await fetch(`${baseUrl}/api/reservations/2/bill`, { headers: { Cookie } });
  assert.equal(otherSharedBill.status, 403);

  // 4. Customer #1 tries to cancel Customer #2's reservation -> 403
  setMockPool(async () => [[{ res_id: 2, customer_id: 2, status: 'Confirmed' }]]);
  const otherCancel = await fetch(`${baseUrl}/api/customer/reservations/2/cancel`, {
    method: 'PATCH',
    headers: { Cookie, 'X-CSRF-Token': csrfToken }
  });
  assert.equal(otherCancel.status, 403);

  // 5. Customer #1 tries to submit a service request on Customer #2's reservation -> 403
  setMockPool(async () => [[{ res_id: 7, customer_id: 2, room_no: 202, status: 'CheckedIn' }]]);
  const otherSr = await fetch(`${baseUrl}/api/customer/service-requests`, {
    method: 'POST',
    headers: { Cookie, 'X-CSRF-Token': csrfToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ reservation_id: 7, category: 'Housekeeping', description: 'Test isolation' })
  });
  assert.equal(otherSr.status, 403);
});

test('RBAC-06: Logout requires CSRF, revokes session immediately, and expired sessions return 401', async () => {
  resetRateLimits();
  setMockPool(async () => [[{
    user_id: 1,
    email: 'owner@grandstay.demo',
    password_hash: OWNER_TEST_HASH,
    role: 'OWNER',
    customer_id: null,
    customer_name: null,
    customer_phone: null
  }]]);

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner@grandstay.demo', password: 'TestOwner#123', role: 'OWNER' })
  });
  const cookies = extractCookiesFromResponse(loginRes);
  const csrf = cookies.map.gs_csrf;

  // Before logout -> /api/auth/me returns 200
  const meBefore = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookies.cookieHeader } });
  assert.equal(meBefore.status, 200);

  // Logout without CSRF -> 403
  const logoutNoCsrf = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: cookies.cookieHeader }
  });
  assert.equal(logoutNoCsrf.status, 403);

  // Logout with CSRF -> 200
  const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: cookies.cookieHeader, 'X-CSRF-Token': csrf }
  });
  assert.equal(logoutRes.status, 200);

  // After logout -> reusing same cookie returns 401
  const meAfter = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookies.cookieHeader } });
  assert.equal(meAfter.status, 401);

  // Session expiration -> create token with 1ms TTL and wait 15ms
  const shortSess = createSessionToken(
    { user_id: 1, role: 'OWNER', email: 'owner@grandstay.demo', name: 'Exp Test', customer_id: null },
    1
  );
  await new Promise((r) => setTimeout(r, 15));
  const expRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: `gs_token=${encodeURIComponent(shortSess.token)}` }
  });
  assert.equal(expRes.status, 401);
  const expBody = await expRes.json();
  assert.match(expBody.message, /expired/i);
});

test('RBAC-07: Demo autofill is active only on local non-production with explicit env vars and disabled in production', async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevDemoFlag = process.env.DEMO_LOGIN_AUTOFILL;
  const prevOwnerPwd = process.env.DEMO_OWNER_PASSWORD;
  const prevGuestPwd = process.env.DEMO_GUEST_PASSWORD;

  try {
    process.env.NODE_ENV = 'development';
    process.env.DEMO_LOGIN_AUTOFILL = 'true';
    process.env.DEMO_OWNER_PASSWORD = 'DevTestOwnerPassword';
    process.env.DEMO_GUEST_PASSWORD = 'DevTestGuestPassword';

    const devRes = await fetch(`${baseUrl}/api/auth/demo-autofill`);
    assert.equal(devRes.status, 200);
    const devBody = await devRes.json();
    assert.equal(devBody.data.enabled, true);
    assert.equal(devBody.data.accounts.owner.email, 'owner@grandstay.demo');
    assert.equal(devBody.data.accounts.customer.email, 'guest@grandstay.demo');

    // Disabled via DEMO_LOGIN_AUTOFILL=false
    process.env.DEMO_LOGIN_AUTOFILL = 'false';
    const disabledRes = await fetch(`${baseUrl}/api/auth/demo-autofill`);
    const disabledBody = await disabledRes.json();
    assert.equal(disabledBody.data.enabled, false);
    assert.equal(disabledBody.data.accounts, null);

    // Production mode -> NEVER returns demo credentials even if DEMO_LOGIN_AUTOFILL=true
    process.env.NODE_ENV = 'production';
    process.env.DEMO_LOGIN_AUTOFILL = 'true';
    const prodRes = await fetch(`${baseUrl}/api/auth/demo-autofill`);
    const prodBody = await prodRes.json();
    assert.equal(prodBody.data.enabled, false);
    assert.equal(prodBody.data.accounts, null);
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;

    if (prevDemoFlag === undefined) delete process.env.DEMO_LOGIN_AUTOFILL;
    else process.env.DEMO_LOGIN_AUTOFILL = prevDemoFlag;

    if (prevOwnerPwd === undefined) delete process.env.DEMO_OWNER_PASSWORD;
    else process.env.DEMO_OWNER_PASSWORD = prevOwnerPwd;

    if (prevGuestPwd === undefined) delete process.env.DEMO_GUEST_PASSWORD;
    else process.env.DEMO_GUEST_PASSWORD = prevGuestPwd;
  }
});

test('RBAC-08: State-changing endpoints reject missing or mismatched X-CSRF-Token with 403 Forbidden', async () => {
  const { Cookie } = makeAuthHeaders({
    user_id: 1,
    role: 'OWNER',
    email: 'owner@grandstay.demo',
    name: 'CSRF Owner',
    customer_id: null
  });

  // Missing X-CSRF-Token -> 403
  const missingCsrf = await fetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { Cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ room_no: 205, type_id: 2, floor: 2 })
  });
  assert.equal(missingCsrf.status, 403);

  // Wrong X-CSRF-Token -> 403
  const badCsrf = await fetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { Cookie, 'X-CSRF-Token': 'forged-token-123', 'Content-Type': 'application/json' },
    body: JSON.stringify({ room_no: 205, type_id: 2, floor: 2 })
  });
  assert.equal(badCsrf.status, 403);
});

test('RBAC-09: Login rate limiter blocks excessive failed login attempts with 429 Too Many Requests', async () => {
  resetRateLimits();
  setMockPool(async () => [[]]);

  try {
    let lastStatus = 200;
    let retryAfter = null;
    for (let i = 0; i < 13; i++) {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'nobody@grandstay.demo', password: 'WrongPassword!' })
      });
      lastStatus = res.status;
      retryAfter = res.headers.get('retry-after');
    }
    assert.equal(lastStatus, 429);
    assert.ok(Number(retryAfter) > 0);
  } finally {
    resetRateLimits();
  }
});
