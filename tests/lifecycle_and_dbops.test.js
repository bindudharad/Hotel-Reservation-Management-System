/**
 * Reservation Lifecycle, Room Status Consistency, Health Checks & DBMS Operations API Tests
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { pool } = require('../backend/src/config/db');
const { closeMongo } = require('../backend/src/config/mongodb');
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
    id: 'owner-lifecycle',
    role: 'OWNER',
    email: 'owner@grandstay.demo',
    name: 'Lifecycle Owner',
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
  await closeMongo();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('PATCH /api/reservations/:id/check-in enforces Confirmed -> CheckedIn transition and updates room to Occupied', async () => {
  const executedSql = [];
  setMockPool(async (sql) => {
    executedSql.push(sql);
    if (sql.includes('FROM Reservation WHERE res_id')) return [[{ res_id: 9, room_no: 302, status: 'Confirmed' }]];
    if (sql.includes('FROM Room WHERE room_no')) return [[{ room_no: 302, status: 'Available' }]];
    if (sql.includes("status = 'CheckedIn' AND res_id <>")) return [[]];
    return [{ affectedRows: 1 }];
  });

  const okRes = await authFetch(`${baseUrl}/api/reservations/9/check-in`, { method: 'PATCH' });
  assert.equal(okRes.status, 200);
  const okBody = await okRes.json();
  assert.equal(okBody.data.status, 'CheckedIn');
  assert.ok(executedSql.some((s) => s.includes("UPDATE Room SET status = 'Occupied'")));

  // Invalid transition: CheckedOut -> CheckedIn must fail with 409
  setMockPool(async (sql) => {
    if (sql.includes('FROM Reservation WHERE res_id')) return [[{ res_id: 1, room_no: 101, status: 'CheckedOut' }]];
    return [[]];
  });
  const badRes = await authFetch(`${baseUrl}/api/reservations/1/check-in`, { method: 'PATCH' });
  assert.equal(badRes.status, 409);

  // Room under Maintenance -> 409
  setMockPool(async (sql) => {
    if (sql.includes('FROM Reservation WHERE res_id')) return [[{ res_id: 9, room_no: 104, status: 'Confirmed' }]];
    if (sql.includes('FROM Room WHERE room_no')) return [[{ room_no: 104, status: 'Maintenance' }]];
    return [[]];
  });
  const maintRes = await authFetch(`${baseUrl}/api/reservations/9/check-in`, { method: 'PATCH' });
  assert.equal(maintRes.status, 409);
});

test('PATCH /api/reservations/:id/check-out enforces CheckedIn -> CheckedOut and marks room Available', async () => {
  const executedSql = [];
  setMockPool(async (sql) => {
    executedSql.push(sql);
    if (sql.includes('FROM Reservation WHERE res_id')) return [[{ res_id: 6, room_no: 102, status: 'CheckedIn' }]];
    if (sql.includes('FROM Room WHERE room_no')) return [[{ room_no: 102, status: 'Occupied' }]];
    if (sql.includes("status = 'CheckedIn' AND res_id <>")) return [[]];
    return [{ affectedRows: 1 }];
  });

  const okRes = await authFetch(`${baseUrl}/api/reservations/6/check-out`, { method: 'PATCH' });
  assert.equal(okRes.status, 200);
  const okBody = await okRes.json();
  assert.equal(okBody.data.status, 'CheckedOut');
  assert.ok(executedSql.some((s) => s.includes("UPDATE Room SET status = 'Available'")));

  // Invalid transition: Confirmed -> CheckedOut must fail with 409
  setMockPool(async (sql) => {
    if (sql.includes('FROM Reservation WHERE res_id')) return [[{ res_id: 9, room_no: 302, status: 'Confirmed' }]];
    return [[]];
  });
  const badRes = await authFetch(`${baseUrl}/api/reservations/9/check-out`, { method: 'PATCH' });
  assert.equal(badRes.status, 409);
});

test('PATCH /api/reservations/:id/cancel rejects cancelling CheckedIn or CheckedOut reservations (409)', async () => {
  setMockPool(async () => [[{ res_id: 6, status: 'CheckedIn' }]]);
  const resCheckedIn = await authFetch(`${baseUrl}/api/reservations/6/cancel`, { method: 'PATCH' });
  assert.equal(resCheckedIn.status, 409);

  setMockPool(async () => [[{ res_id: 1, status: 'CheckedOut' }]]);
  const resCheckedOut = await authFetch(`${baseUrl}/api/reservations/1/cancel`, { method: 'PATCH' });
  assert.equal(resCheckedOut.status, 409);
});

test('PATCH /api/rooms/:roomNo/status blocks Maintenance or Available while a guest is CheckedIn', async () => {
  setMockPool(async (sql) => {
    if (sql.includes("status = 'CheckedIn'")) return [[{ res_id: 6 }]];
    return [{ affectedRows: 1 }];
  });
  const res = await authFetch(`${baseUrl}/api/rooms/102/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'Maintenance' })
  });
  assert.equal(res.status, 409);
});

test('GET /api/db-operations/catalog returns all 10 MySQL and 8 MongoDB categories and rejects arbitrary operationId', async () => {
  const catRes = await authFetch(`${baseUrl}/api/db-operations/catalog`);
  assert.equal(catRes.status, 200);
  const catBody = await catRes.json();
  assert.equal(catBody.data.mysql.length, 10);
  assert.equal(catBody.data.mongodb.length, 8);

  // Reject arbitrary / non-whitelisted operationId
  const badExec = await authFetch(`${baseUrl}/api/db-operations/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ operationId: 'DROP TABLE Reservation;' })
  });
  assert.equal(badExec.status, 400);
});

test('GET /api/health/databases reports MySQL and MongoDB status independently', async () => {
  setMockPool(async () => [[{ db: 'hotel_reservation_db', version: '8.0.40' }]]);
  const res = await authFetch(`${baseUrl}/api/health/databases`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(body.data.mysql.status, 'connected');
  assert.ok(['connected', 'unavailable'].includes(body.data.mongodb.status));
});

test('Room status consistency prevents manual Occupied status without active CheckedIn reservation', async () => {
  // 1. Creating a new room directly as Occupied -> 409
  const createOcc = await authFetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ room_no: 209, type_id: 2, floor: 2, status: 'Occupied' })
  });
  assert.equal(createOcc.status, 409);

  // 2. Updating Room 103 to Occupied with no CheckedIn reservation -> 409
  setMockPool(async (sql) => {
    if (sql.includes("status = 'CheckedIn'")) return [[]];
    return [{ affectedRows: 1 }];
  });
  const manualOcc = await authFetch(`${baseUrl}/api/rooms/103/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'Occupied' })
  });
  assert.equal(manualOcc.status, 409);

  // 3. Updating Room 102 to Occupied when CheckedIn reservation exists -> 200
  setMockPool(async (sql) => {
    if (sql.includes("status = 'CheckedIn'")) return [[{ res_id: 6 }]];
    return [{ affectedRows: 1 }];
  });
  const validOcc = await authFetch(`${baseUrl}/api/rooms/102/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'Occupied' })
  });
  assert.equal(validOcc.status, 200);
});

test('GET /api/public/overview exposes room rates without private revenue, customer, or occupancy telemetry', async () => {
  setMockPool(async (sql) => {
    if (sql.includes('FROM RoomType')) {
      return [[
        { type_id: 1, type_name: 'Standard', price_per_night: '2500.00' },
        { type_id: 4, type_name: 'Presidential Suite', price_per_night: '7500.00' }
      ]];
    }
    if (sql.includes('total_floors')) return [[{ total_floors: 4 }]];
    return [[]];
  });

  const res = await originalFetch(`${baseUrl}/api/public/overview`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.total_categories, 2);
  assert.equal(body.data.min_price, 2500);
  assert.equal(body.data.max_price, 7500);
  assert.equal('realized_revenue' in body.data, false);
  assert.equal('total_customers' in body.data, false);
  assert.equal('total_reservations' in body.data, false);
  assert.equal('occupancy_rate' in body.data, false);
});
