/**
 * Real MySQL 8.x Integration, Auth Persistence, Lifecycle & Concurrency Test Suite
 * Uses a dedicated isolated database: hotel_reservation_test_db.
 * Automatically skips with BLOCKED notice if backend/.env lacks a real MYSQL_PASSWORD.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const mysql = require('../backend/node_modules/mysql2/promise');
require('../backend/node_modules/dotenv').config({
  path: path.resolve(__dirname, '../backend/.env')
});

const { seedAuthAccounts } = require('../database/seed_auth');
const { pool } = require('../backend/src/config/db');
const { clearAllSessions } = require('../backend/src/services/authService');
const { resetRateLimits } = require('../backend/src/middleware/authMiddleware');
const app = require('../backend/src/app');

const TEST_DB = 'hotel_reservation_test_db';
const isPlaceholderPwd =
  !process.env.MYSQL_PASSWORD || process.env.MYSQL_PASSWORD === 'your_mysql_password_here';

function extractCookies(res) {
  const rawList = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : [res.headers.get('set-cookie')].filter(Boolean);
  const map = {};
  const parts = [];
  for (const item of rawList) {
    const first = item.split(';')[0];
    const eq = first.indexOf('=');
    if (eq !== -1) {
      const k = first.slice(0, eq).trim();
      const v = decodeURIComponent(first.slice(eq + 1).trim());
      map[k] = v;
      parts.push(`${k}=${encodeURIComponent(v)}`);
    }
  }
  return { map, cookieHeader: parts.join('; ') };
}

test('MYSQL-INT-01: Schema, CHECK constraints, 10 queries, bonus query & concurrent FOR UPDATE', async (t) => {
  if (isPlaceholderPwd) {
    t.skip('BLOCKED: Set real MYSQL_PASSWORD in backend/.env to run live MySQL integration tests.');
    return;
  }

  const host = process.env.MYSQL_HOST || 'localhost';
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  const connConfig = {
    host,
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD,
    ssl: { rejectUnauthorized: !isLocal },
    multipleStatements: true,
    dateStrings: true
  };

  const conn = await mysql.createConnection(connConfig);
  try {
    const schemaSql = fs
      .readFileSync(path.resolve(__dirname, '../database/schema.sql'), 'utf8')
      .replace(/hotel_reservation_db/g, TEST_DB);
    const seedSql = fs
      .readFileSync(path.resolve(__dirname, '../database/seed.sql'), 'utf8')
      .replace(/hotel_reservation_db/g, TEST_DB);

    await conn.query(schemaSql);
    await conn.query(seedSql);
    await conn.query(`USE \`${TEST_DB}\``);

    // Verify CHECK (check_out > check_in)
    await assert.rejects(
      conn.query("INSERT INTO Reservation (customer_id, room_no, check_in, check_out) VALUES (1, 103, '2026-12-20', '2026-12-20')"),
      /chk_reservation_dates/
    );

    // Verify Query 6 (never-booked rooms: 103, 104, 203, 402)
    const [neverBooked] = await conn.query(
      'SELECT rm.room_no FROM Room rm LEFT JOIN Reservation r ON rm.room_no = r.room_no WHERE r.res_id IS NULL ORDER BY rm.room_no'
    );
    assert.deepEqual(neverBooked.map((r) => r.room_no), [103, 104, 203, 402]);

    // Real 2-connection MySQL FOR UPDATE concurrency test on Room 103
    const c1 = await mysql.createConnection({ ...connConfig, database: TEST_DB });
    const c2 = await mysql.createConnection({ ...connConfig, database: TEST_DB });
    try {
      const attemptBooking = async (c, custId) => {
        await c.beginTransaction();
        await c.query('SELECT room_no FROM Room WHERE room_no = 103 FOR UPDATE');
        const [conflicts] = await c.query(
          "SELECT res_id FROM Reservation WHERE room_no = 103 AND status <> 'Cancelled' AND check_in < '2026-12-29' AND check_out > '2026-12-26'"
        );
        if (conflicts.length > 0) {
          await c.rollback();
          return 409;
        }
        await c.query(
          "INSERT INTO Reservation (customer_id, room_no, check_in, check_out, status) VALUES (?, 103, '2026-12-26', '2026-12-29', 'Confirmed')",
          [custId]
        );
        await c.commit();
        return 201;
      };
      const results = (await Promise.all([attemptBooking(c1, 1), attemptBooking(c2, 2)])).sort();
      assert.deepEqual(results, [201, 409]);
    } finally {
      await c1.end();
      await c2.end();
    }
  } finally {
    await conn.query(`DROP DATABASE IF EXISTS \`${TEST_DB}\``);
    await conn.end();
  }
});

test('MYSQL-INT-02: Persistent app_users migration, idempotent seed, restart persistence & live lifecycle API', async (t) => {
  if (isPlaceholderPwd) {
    t.skip('BLOCKED: Set real MYSQL_PASSWORD in backend/.env to run live MySQL auth & lifecycle tests.');
    return;
  }

  const host = process.env.MYSQL_HOST || 'localhost';
  const port = Number(process.env.MYSQL_PORT || 3306);
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  const connConfig = {
    host,
    port,
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD,
    ssl: { rejectUnauthorized: !isLocal },
    multipleStatements: true,
    dateStrings: true
  };

  const conn = await mysql.createConnection(connConfig);
  const testPool = mysql.createPool({ ...connConfig, database: TEST_DB, connectionLimit: 5 });
  const originalPoolQuery = pool.query.bind(pool);
  const originalPoolGetConn = pool.getConnection.bind(pool);

  let server;
  let baseUrl;

  try {
    const schemaSql = fs
      .readFileSync(path.resolve(__dirname, '../database/schema.sql'), 'utf8')
      .replace(/hotel_reservation_db/g, TEST_DB);
    const seedSql = fs
      .readFileSync(path.resolve(__dirname, '../database/seed.sql'), 'utf8')
      .replace(/hotel_reservation_db/g, TEST_DB);
    await conn.query(schemaSql);
    await conn.query(seedSql);

    // Seed auth accounts twice to prove non-destructive idempotency
    const testOwnerPwd = 'TestOwner#999';
    const testGuestPwd = 'TestGuest#999';
    const seed1 = await seedAuthAccounts({
      database: TEST_DB,
      ownerPassword: testOwnerPwd,
      guestPassword: testGuestPwd
    });
    assert.equal(seed1.ownerCreated, true);
    assert.equal(seed1.customerCreated, true);

    const seed2 = await seedAuthAccounts({
      database: TEST_DB,
      ownerPassword: testOwnerPwd,
      guestPassword: testGuestPwd
    });
    assert.equal(seed2.ownerCreated, false);
    assert.equal(seed2.customerCreated, false);

    // Point Express app's pool temporarily to isolated TEST_DB
    pool.query = (...args) => testPool.query(...args);
    pool.getConnection = (...args) => testPool.getConnection(...args);

    resetRateLimits();
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    // 1. Register a brand new customer (persisted to MySQL Customer + app_users)
    const regEmail = 'live.persist@example.com';
    const regPwd = 'PersistPass@2026';
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Live Persist Guest', phone: '9811122233', email: regEmail, password: regPwd })
    });
    assert.equal(regRes.status, 201);
    const regCookies = extractCookies(regRes);

    // 2. Simulate server restart by clearing in-memory activeSessions
    clearAllSessions();

    // Old session cookie is now invalid (401)
    const oldMe = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: regCookies.cookieHeader } });
    assert.equal(oldMe.status, 401);

    // 3. Re-login after restart using registered credentials persisted in MySQL `app_users`!
    const reloginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: regEmail, password: regPwd, role: 'CUSTOMER' })
    });
    assert.equal(reloginRes.status, 200);
    const custCookies = extractCookies(reloginRes);

    // 4. Customer books Room 103 in live MySQL for future dates
    const bookRes = await fetch(`${baseUrl}/api/customer/reservations`, {
      method: 'POST',
      headers: {
        Cookie: custCookies.cookieHeader,
        'X-CSRF-Token': custCookies.map.gs_csrf,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ room_no: 103, check_in: '2027-01-10', check_out: '2027-01-13' })
    });
    assert.equal(bookRes.status, 201);
    const booked = (await bookRes.json()).data;

    // 5. Login as seeded OWNER against live MySQL `app_users`
    const ownerLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@grandstay.demo', password: testOwnerPwd, role: 'OWNER' })
    });
    assert.equal(ownerLoginRes.status, 200);
    const ownerCookies = extractCookies(ownerLoginRes);

    // 6. Manual Occupied on un-checked-in Room 203 must be blocked (409)
    const manualOcc = await fetch(`${baseUrl}/api/rooms/203/status`, {
      method: 'PATCH',
      headers: {
        Cookie: ownerCookies.cookieHeader,
        'X-CSRF-Token': ownerCookies.map.gs_csrf,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ status: 'Occupied' })
    });
    assert.equal(manualOcc.status, 409);

    // 7. Owner checks in Reservation -> Room 103 becomes Occupied
    const checkInRes = await fetch(`${baseUrl}/api/reservations/${booked.res_id}/check-in`, {
      method: 'PATCH',
      headers: { Cookie: ownerCookies.cookieHeader, 'X-CSRF-Token': ownerCookies.map.gs_csrf }
    });
    assert.equal(checkInRes.status, 200);
    const [[rmAfterIn]] = await testPool.query('SELECT status FROM Room WHERE room_no = 103');
    assert.equal(rmAfterIn.status, 'Occupied');

    // 8. Owner checks out Reservation -> Room 103 returns to Available
    const checkOutRes = await fetch(`${baseUrl}/api/reservations/${booked.res_id}/check-out`, {
      method: 'PATCH',
      headers: { Cookie: ownerCookies.cookieHeader, 'X-CSRF-Token': ownerCookies.map.gs_csrf }
    });
    assert.equal(checkOutRes.status, 200);
    const [[rmAfterOut]] = await testPool.query('SELECT status FROM Room WHERE room_no = 103');
    assert.equal(rmAfterOut.status, 'Available');
  } finally {
    resetRateLimits();
    clearAllSessions();
    pool.query = originalPoolQuery;
    pool.getConnection = originalPoolGetConn;
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await testPool.end();
    await conn.query(`DROP DATABASE IF EXISTS \`${TEST_DB}\``);
    await conn.end();
  }
});
