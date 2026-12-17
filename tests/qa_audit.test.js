const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const os = require('node:os');

const { pool } = require('../backend/src/config/db');
const { createSessionToken } = require('../backend/src/services/authService');
const app = require('../backend/src/app');

let server;
let baseUrl;
let ownerCookie;
let ownerCsrf;

const originalFetch = global.fetch;
function authFetch(url, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  const needsCsrf = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
  return originalFetch(url, {
    ...options,
    headers: {
      Cookie: ownerCookie,
      ...(needsCsrf ? { 'X-CSRF-Token': ownerCsrf } : {}),
      ...(options.headers || {})
    }
  });
}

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

test.before(async () => {
  const sess = createSessionToken({
    id: 'owner-qa',
    role: 'OWNER',
    email: 'owner@grandstay.demo',
    name: 'QA Owner',
    customer_id: null
  });
  ownerCsrf = sess.csrfToken;
  ownerCookie = `gs_token=${encodeURIComponent(sess.token)}; gs_csrf=${encodeURIComponent(sess.csrfToken)}`;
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
  pool.query = originalQuery;
  pool.getConnection = originalGetConnection;
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('QA-SEC-01: SQL injection payload in customer search is safely parameterized', async () => {
  let capturedSql = '';
  let capturedParams = [];
  setMockPool(async (sql, params) => {
    capturedSql = sql;
    capturedParams = params || [];
    return [[]];
  });
  const payload = "' OR '1'='1";
  const res = await authFetch(`${baseUrl}/api/customers?search=${encodeURIComponent(payload)}`);
  assert.equal(res.status, 200);
  assert.ok(capturedSql.includes('LIKE ?'));
  assert.equal(capturedParams[0], `%${payload}%`);
});

test('QA-SEC-02: Malformed JSON returns 400 without exposing stack trace', async () => {
  const res = await authFetch(`${baseUrl}/api/customers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad json'
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.equal('stack' in body, false);
});

test('QA-SEC-03: Database connection error (ER_ACCESS_DENIED_ERROR) returns 503 without leaking credentials', async () => {
  setMockPool(async () => {
    const err = new Error("Access denied for user 'root'@'localhost'");
    err.code = 'ER_ACCESS_DENIED_ERROR';
    throw err;
  });
  const res = await authFetch(`${baseUrl}/api/dashboard`);
  assert.equal(res.status, 503);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.ok(!body.message.includes('password'));
});

test('QA-SEC-04: Oversized customer name (>100 chars) should be rejected with 400', async () => {
  setMockPool(async () => [{ insertId: 99 }]);
  const longName = 'A'.repeat(150);
  const res = await authFetch(`${baseUrl}/api/customers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: longName, phone: '9845099999', email: 'long@example.com' })
  });
  assert.equal(res.status, 400);
});

test('QA-CONC-01: Concurrent overlapping bookings for same room allow only 1 success and 1 conflict (409)', async () => {
  const bookings = [];
  let locked = false;

  const statefulQuery = async (sql, params = []) => {
    if (sql.includes('FROM Customer')) return [[{ customer_id: params[0], name: 'Guest' }]];
    if (sql.includes('FROM Room WHERE room_no')) {
      while (locked) {
        await new Promise((r) => setTimeout(r, 5));
      }
      locked = true;
      return [[{ room_no: params[0], status: 'Available' }]];
    }
    if (sql.includes('FROM Reservation') && sql.includes('check_in <')) {
      const [roomNo, reqOut, reqIn] = params;
      const conflicts = bookings.filter(
        (b) => b.room_no === roomNo && b.status !== 'Cancelled' && b.check_in < reqOut && b.check_out > reqIn
      );
      return [conflicts];
    }
    if (sql.startsWith('INSERT INTO Reservation')) {
      const [customer_id, room_no, check_in, check_out] = params;
      const res_id = bookings.length + 1;
      bookings.push({ res_id, customer_id, room_no, check_in, check_out, status: 'Confirmed' });
      return [{ insertId: res_id }];
    }
    if (sql.includes('vw_customer_bill')) {
      return [[{ res_id: params[0], total_bill: '5000.00' }]];
    }
    return [[]];
  };

  pool.query = statefulQuery;
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    commit: async () => { locked = false; },
    rollback: async () => { locked = false; },
    release: () => { locked = false; },
    query: statefulQuery
  });

  const [r1, r2] = await Promise.all([
    authFetch(`${baseUrl}/api/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer_id: 1, room_no: 103, check_in: '2026-12-20', check_out: '2026-12-23' })
    }),
    authFetch(`${baseUrl}/api/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customer_id: 2, room_no: 103, check_in: '2026-12-21', check_out: '2026-12-24' })
    })
  ]);

  const statuses = [r1.status, r2.status].sort();
  assert.deepEqual(statuses, [201, 409]);
  assert.equal(bookings.length, 1);

  // Adjacent check-out/check-in date should succeed (Dec 23 -> Dec 25)
  const adj = await authFetch(`${baseUrl}/api/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customer_id: 2, room_no: 103, check_in: '2026-12-23', check_out: '2026-12-25' })
  });
  assert.equal(adj.status, 201);
});

test('QA-PERF-01: Measure API response times across 50 requests', async () => {
  setMockPool(async () => [[]]);
  const timings = [];
  const total = 50;
  let errors = 0;

  const t0 = performance.now();
  for (let i = 0; i < total; i++) {
    const start = performance.now();
    const res = await authFetch(`${baseUrl}/api/health`);
    const elapsed = performance.now() - start;
    timings.push(elapsed);
    if (!res.ok) errors++;
  }
  const totalMs = performance.now() - t0;
  timings.sort((a, b) => a - b);
  const avg = timings.reduce((s, v) => s + v, 0) / timings.length;
  const median = timings[Math.floor(timings.length / 2)];
  const p95 = timings[Math.floor(timings.length * 0.95)];

  console.log(
    `[PERF] Host=${os.cpus()[0]?.model || 'unknown'} | RAM=${Math.round(os.totalmem() / 1024 ** 3)}GB | ` +
    `Requests=${total} | Errors=${errors} | Avg=${avg.toFixed(2)}ms | Median=${median.toFixed(2)}ms | ` +
    `P95=${p95.toFixed(2)}ms | Throughput=${((total / totalMs) * 1000).toFixed(1)} req/s`
  );
  assert.equal(errors, 0);
});
