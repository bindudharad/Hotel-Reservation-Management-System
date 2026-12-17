/**
 * Live MongoDB Integration & Service Requests API Test Suite
 * Tests direct MongoDB operations in an isolated disposable database (`hotel_nosql_test_db`)
 * AND live Express API endpoints for `/api/service-requests` and `/api/db-operations/execute`.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const mongo = require('../mongodb/connection');
const { createSessionToken } = require('../backend/src/services/authService');
const app = require('../backend/src/app');

const TEST_MONGO_DB = 'hotel_nosql_test_db';
let server;
let baseUrl;
let mongoAvailable = false;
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

test.before(async () => {
  const sess = createSessionToken({
    id: 'owner-mongo',
    role: 'OWNER',
    email: 'owner@grandstay.demo',
    name: 'Mongo Owner',
    customer_id: null
  });
  ownerCsrf = sess.csrfToken;
  ownerCookie = `gs_token=${encodeURIComponent(sess.token)}; gs_csrf=${encodeURIComponent(sess.csrfToken)}`;
  const health = await mongo.checkMongoHealth();
  mongoAvailable = health.status === 'connected';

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
  if (mongoAvailable) {
    try {
      const db = await mongo.connectMongo(TEST_MONGO_DB);
      await db.dropDatabase();
    } catch (_) {
      // ignore cleanup error
    }
  }
  await mongo.closeMongo();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('MONGO-INT-01: Isolated DB CRUD, projection, filter, sort, limit, aggregate, and unique index', async (t) => {
  if (!mongoAvailable) {
    t.skip('BLOCKED: Local MongoDB service is unavailable on MONGODB_URI.');
    return;
  }

  const col = await mongo.getServiceRequestsCollection(TEST_MONGO_DB);
  await col.deleteMany({});

  const now = new Date();
  // insertOne
  const ins1 = await col.insertOne({
    request_id: 'SR_T01',
    reservation_id: 6,
    room_no: 102,
    category: 'Housekeeping',
    description: 'Extra bath towels',
    priority: 'Medium',
    status: 'Pending',
    created_at: new Date(now.getTime() - 3600000),
    updated_at: now
  });
  assert.equal(ins1.acknowledged, true);

  // Unique index enforcement on request_id
  await assert.rejects(
    col.insertOne({
      request_id: 'SR_T01',
      reservation_id: 6,
      room_no: 102,
      category: 'Housekeeping',
      description: 'Duplicate ID should fail',
      priority: 'Low',
      status: 'Pending',
      created_at: now,
      updated_at: now
    }),
    /E11000/
  );

  // insertMany
  const insMany = await col.insertMany([
    {
      request_id: 'SR_T02',
      reservation_id: 7,
      room_no: 202,
      category: 'Room Service',
      description: 'Breakfast platter',
      priority: 'High',
      status: 'Pending',
      created_at: now,
      updated_at: now
    },
    {
      request_id: 'SR_T03',
      reservation_id: 9,
      room_no: 302,
      category: 'Housekeeping',
      description: 'Room turndown service',
      priority: 'Low',
      status: 'Pending',
      created_at: new Date(now.getTime() - 7200000),
      updated_at: now
    }
  ]);
  assert.equal(insMany.insertedCount, 2);

  // findOne + projection
  const one = await col.findOne({ request_id: 'SR_T02' }, { projection: { _id: 0, request_id: 1, category: 1 } });
  assert.deepEqual(one, { request_id: 'SR_T02', category: 'Room Service' });

  // filter + sort + limit
  const top1 = await col
    .find({ status: 'Pending' })
    .sort({ created_at: -1 })
    .limit(1)
    .toArray();
  assert.equal(top1.length, 1);
  assert.equal(top1[0].request_id, 'SR_T02');

  // updateOne
  const upd1 = await col.updateOne({ request_id: 'SR_T01' }, { $set: { status: 'In Progress' } });
  assert.equal(upd1.modifiedCount, 1);

  // updateMany
  const updMany = await col.updateMany({ status: 'Pending' }, { $set: { status: 'Completed' } });
  assert.equal(updMany.modifiedCount, 2);

  // countDocuments
  assert.equal(await col.countDocuments({}), 3);
  assert.equal(await col.countDocuments({ status: 'Completed' }), 2);

  // aggregate
  const agg = await col
    .aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ])
    .toArray();
  assert.equal(agg[0]._id, 'Housekeeping');
  assert.equal(agg[0].count, 2);

  // deleteOne
  const del = await col.deleteOne({ request_id: 'SR_T03' });
  assert.equal(del.deletedCount, 1);
  assert.equal(await col.countDocuments({}), 2);

  // Indexes check
  const indexes = await col.indexes();
  assert.ok(indexes.some((i) => i.name === 'uq_service_request_id' && i.unique === true));
});

test('MONGO-API-01: Live /api/service-requests CRUD & all 8 MongoDB DBMS operations', async (t) => {
  if (!mongoAvailable) {
    t.skip('BLOCKED: Local MongoDB service is unavailable on MONGODB_URI.');
    return;
  }

  const testReqId = 'SR_API_TEST_99';
  // Clean up if leftover
  await authFetch(`${baseUrl}/api/service-requests/${testReqId}`, { method: 'DELETE' });

  // 1. Create
  const createRes = await authFetch(`${baseUrl}/api/service-requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      request_id: testReqId,
      reservation_id: 6,
      room_no: 102,
      category: 'Housekeeping',
      description: 'API integration test service request',
      priority: 'High'
    })
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.equal(created.data.request_id, testReqId);

  // 2. Duplicate -> 409
  const dupRes = await authFetch(`${baseUrl}/api/service-requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      request_id: testReqId,
      reservation_id: 6,
      room_no: 102,
      category: 'Housekeeping',
      description: 'Duplicate request_id test',
      priority: 'Low'
    })
  });
  assert.equal(dupRes.status, 409);

  // 3. Retrieve by ID & list
  const getOneRes = await authFetch(`${baseUrl}/api/service-requests/${testReqId}`);
  assert.equal(getOneRes.status, 200);
  const listRes = await authFetch(`${baseUrl}/api/service-requests?room_no=102`);
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  assert.ok(listBody.data.some((d) => d.request_id === testReqId));

  // 4. Update
  const patchRes = await authFetch(`${baseUrl}/api/service-requests/${testReqId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'Completed', priority: 'Low' })
  });
  assert.equal(patchRes.status, 200);
  const patched = await patchRes.json();
  assert.equal(patched.data.status, 'Completed');

  // 5. Delete
  const delRes = await authFetch(`${baseUrl}/api/service-requests/${testReqId}`, { method: 'DELETE' });
  assert.equal(delRes.status, 200);

  // 6. Execute all 8 MongoDB DBMS demonstration operations via API
  const mongoOpIds = [
    'mongo_db_collection',
    'mongo_insert',
    'mongo_find',
    'mongo_update',
    'mongo_delete',
    'mongo_filter_sort',
    'mongo_aggregate',
    'mongo_indexing'
  ];
  for (const opId of mongoOpIds) {
    const opRes = await authFetch(`${baseUrl}/api/db-operations/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operationId: opId })
    });
    assert.equal(opRes.status, 200, `MongoDB operation ${opId} should return 200`);
    const opBody = await opRes.json();
    assert.equal(opBody.success, true);
  }
});
