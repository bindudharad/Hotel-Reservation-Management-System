const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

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

// Stubbed query handler so API routes, validation, transactions, and error handling
// can be thoroughly verified even without live MySQL credentials in CI/local env.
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
    id: 'owner-test',
    role: 'OWNER',
    email: 'owner@grandstay.demo',
    name: 'Test Owner',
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

test('GET /api/health returns 200 OK', async () => {
  const res = await authFetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
});

test('POST /api/customers validates input and handles duplicate email/phone (409)', async () => {
  // Invalid email -> 400
  const badRes = await authFetch(`${baseUrl}/api/customers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test User', phone: '9845011223', email: 'bad-email' })
  });
  assert.equal(badRes.status, 400);

  // Duplicate -> 409
  setMockPool(async () => {
    const err = new Error('Duplicate entry');
    err.code = 'ER_DUP_ENTRY';
    throw err;
  });
  const dupRes = await authFetch(`${baseUrl}/api/customers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Aarav', phone: '9845011223', email: 'aarav.sharma@example.com' })
  });
  assert.equal(dupRes.status, 409);

  // Valid -> 201
  setMockPool(async (sql) => {
    if (sql.startsWith('INSERT INTO Customer')) return [{ insertId: 8 }];
    return [[{ customer_id: 8, name: 'Meera Rao', phone: '9845099887', email: 'meera@example.com' }]];
  });
  const okRes = await authFetch(`${baseUrl}/api/customers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Meera Rao', phone: '9845099887', email: 'meera@example.com' })
  });
  assert.equal(okRes.status, 201);
  const okBody = await okRes.json();
  assert.equal(okBody.data.customer_id, 8);
});

test('POST /api/rooms creates a room and rejects invalid floor/room_no', async () => {
  const badRes = await authFetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ room_no: -5, type_id: 1, floor: 1 })
  });
  assert.equal(badRes.status, 400);

  setMockPool(async (sql) => {
    if (sql.includes('FROM RoomType')) return [[{ type_id: 2 }]];
    if (sql.startsWith('INSERT INTO Room')) return [{ affectedRows: 1 }];
    return [[{ room_no: 205, type_id: 2, type_name: 'Deluxe', floor: 2, price_per_night: '4000.00', status: 'Available' }]];
  });
  const okRes = await authFetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ room_no: 205, type_id: 2, floor: 2, status: 'Available' })
  });
  assert.equal(okRes.status, 201);
  const body = await okRes.json();
  assert.equal(body.data.room_no, 205);
});

test('POST /api/reservations enforces check_out > check_in, maintenance guard, double-booking guard, and succeeds when free', async () => {
  // 1. Invalid dates -> 400
  const invalidDateRes = await authFetch(`${baseUrl}/api/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customer_id: 1, room_no: 101, check_in: '2026-12-15', check_out: '2026-12-12' })
  });
  assert.equal(invalidDateRes.status, 400);

  // 2. Room under Maintenance -> 409
  setMockPool(async (sql) => {
    if (sql.includes('FROM Customer')) return [[{ customer_id: 1, name: 'Aarav' }]];
    if (sql.includes('FROM Room WHERE room_no')) return [[{ room_no: 104, status: 'Maintenance' }]];
    return [[]];
  });
  const maintRes = await authFetch(`${baseUrl}/api/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customer_id: 1, room_no: 104, check_in: '2026-12-20', check_out: '2026-12-22' })
  });
  assert.equal(maintRes.status, 409);

  // 3. Overlapping reservation -> 409
  setMockPool(async (sql) => {
    if (sql.includes('FROM Customer')) return [[{ customer_id: 1, name: 'Aarav' }]];
    if (sql.includes('FROM Room WHERE room_no')) return [[{ room_no: 102, status: 'Available' }]];
    if (sql.includes('FROM Reservation')) return [[{ res_id: 5, check_in: '2026-12-02', check_out: '2026-12-05' }]];
    return [[]];
  });
  const overlapRes = await authFetch(`${baseUrl}/api/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customer_id: 1, room_no: 102, check_in: '2026-12-03', check_out: '2026-12-06' })
  });
  assert.equal(overlapRes.status, 409);

  // 4. Valid reservation -> 201 with vw_customer_bill row
  setMockPool(async (sql) => {
    if (sql.includes('FROM Customer')) return [[{ customer_id: 1, name: 'Aarav' }]];
    if (sql.includes('FROM Room WHERE room_no')) return [[{ room_no: 103, status: 'Available' }]];
    if (sql.includes('FROM Reservation')) return [[]];
    if (sql.startsWith('INSERT INTO Reservation')) return [{ insertId: 12 }];
    if (sql.includes('vw_customer_bill')) {
      return [[{
        res_id: 12,
        customer_name: 'Aarav Sharma',
        room_no: 103,
        type_name: 'Standard',
        total_nights: 2,
        price_per_night: '2500.00',
        total_bill: '5000.00',
        reservation_status: 'Confirmed'
      }]];
    }
    return [[]];
  });
  const okRes = await authFetch(`${baseUrl}/api/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ customer_id: 1, room_no: 103, check_in: '2026-12-20', check_out: '2026-12-22' })
  });
  assert.equal(okRes.status, 201);
  const okBody = await okRes.json();
  assert.equal(okBody.data.total_bill, '5000.00');
});

test('GET /api/rooms with date range validates check_out > check_in and handles empty results', async () => {
  const badRes = await authFetch(`${baseUrl}/api/rooms?check_in=2026-12-15&check_out=2026-12-15`);
  assert.equal(badRes.status, 400);

  setMockPool(async () => [[]]);
  const emptyRes = await authFetch(`${baseUrl}/api/rooms?check_in=2026-12-12&check_out=2026-12-15`);
  assert.equal(emptyRes.status, 200);
  const body = await emptyRes.json();
  assert.deepEqual(body.data, []);
});

test('PATCH /api/reservations/:id/cancel handles not found and valid cancellation', async () => {
  setMockPool(async () => [[]]);
  const notFound = await authFetch(`${baseUrl}/api/reservations/999/cancel`, { method: 'PATCH' });
  assert.equal(notFound.status, 404);

  setMockPool(async (sql) => {
    if (sql.startsWith('SELECT res_id')) return [[{ res_id: 10, status: 'Confirmed' }]];
    return [{ affectedRows: 1 }];
  });
  const ok = await authFetch(`${baseUrl}/api/reservations/10/cancel`, { method: 'PATCH' });
  assert.equal(ok.status, 200);
});

test('GET /api/reports returns all structured report datasets', async () => {
  setMockPool(async () => [[]]);
  const res = await authFetch(`${baseUrl}/api/reports`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok('room_type_report' in body.data);
  assert.ok('repeat_customers' in body.data);
  assert.ok('never_booked_rooms' in body.data);
  assert.ok('highest_bill' in body.data);
  assert.ok('current_month_reservations' in body.data);
  assert.ok('above_avg_rooms' in body.data);
});

test('GET /api/rooms supports search parameter and GET /api/dashboard returns revenue_by_type', async () => {
  let capturedParams = [];
  setMockPool(async (_sql, params) => {
    capturedParams = params || [];
    return [[{ room_no: 201, type_name: 'Deluxe', floor: 2, price_per_night: '4000.00', status: 'Available' }]];
  });
  const roomRes = await authFetch(`${baseUrl}/api/rooms?search=201`);
  assert.equal(roomRes.status, 200);
  assert.ok(capturedParams.includes('%201%'));

  setMockPool(async (sql) => {
    if (sql.includes('FROM Room rm') && sql.includes('occupied_rooms')) {
      return [[{ total_rooms: 12, maintenance_rooms: 1, occupied_rooms: 2 }]];
    }
    if (sql.includes('total_customers')) return [[{ total_customers: 7 }]];
    if (sql.includes('total_reservations') && sql.includes('realized_revenue')) {
      return [[{
        total_reservations: 11,
        realized_revenue: 116500,
        confirmed_booking_value: 70500,
        total_booking_value: 187000
      }]];
    }
    return [[]];
  });
  const dashRes = await authFetch(`${baseUrl}/api/dashboard`);
  assert.equal(dashRes.status, 200);
  const dashBody = await dashRes.json();
  assert.equal(dashBody.data.operational_rooms, 11);
  assert.equal(dashBody.data.occupied_rooms, 2);
  assert.equal(dashBody.data.available_rooms, 9);
  assert.equal(dashBody.data.occupancy_rate, 18.2);
  assert.equal(dashBody.data.realized_revenue, 116500);
  assert.equal(dashBody.data.confirmed_booking_value, 70500);
  assert.equal(dashBody.data.total_booking_value, 187000);
  assert.ok(Array.isArray(dashBody.data.revenue_by_type));

  // Zero operational rooms edge case (all rooms in Maintenance)
  setMockPool(async (sql) => {
    if (sql.includes('FROM Room rm') && sql.includes('occupied_rooms')) {
      return [[{ total_rooms: 2, maintenance_rooms: 2, occupied_rooms: 0 }]];
    }
    if (sql.includes('total_customers')) return [[{ total_customers: 0 }]];
    if (sql.includes('total_reservations')) {
      return [[{ total_reservations: 0, realized_revenue: 0, confirmed_booking_value: 0, total_booking_value: 0 }]];
    }
    return [[]];
  });
  const zeroRes = await authFetch(`${baseUrl}/api/dashboard`);
  assert.equal(zeroRes.status, 200);
  const zeroBody = await zeroRes.json();
  assert.equal(zeroBody.data.operational_rooms, 0);
  assert.equal(zeroBody.data.occupancy_rate, 0);
});

test('GET /api/reservations/:id/bill and unknown /api/* route handling', async () => {
  setMockPool(async () => [[{ res_id: 4, customer_name: 'Ananya Kulkarni', total_bill: '52500.00' }]]);
  const billRes = await authFetch(`${baseUrl}/api/reservations/4/bill`);
  assert.equal(billRes.status, 200);
  const billBody = await billRes.json();
  assert.equal(billBody.data.total_bill, '52500.00');

  const notFoundRes = await authFetch(`${baseUrl}/api/does-not-exist`);
  assert.equal(notFoundRes.status, 404);
});
