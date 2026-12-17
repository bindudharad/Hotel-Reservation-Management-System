/**
 * Independent MongoDB Connection Module
 * Secondary NoSQL Database: hotel_nosql_db
 * Collection: service_requests
 *
 * Designed to fail gracefully if MongoDB is unavailable without impacting
 * MySQL relational hotel operations.
 */
const path = require('path');

const backendModules = path.resolve(__dirname, '../backend/node_modules');
const { MongoClient } = require(path.join(backendModules, 'mongodb'));
require(path.join(backendModules, 'dotenv')).config({
  path: path.resolve(__dirname, '../backend/.env')
});

const DEFAULT_URI = 'mongodb://localhost:27017';
const DEFAULT_DB = 'hotel_nosql_db';
const SERVICE_REQUESTS_COLLECTION = 'service_requests';

const SERVICE_REQUEST_SCHEMA = {
  bsonType: 'object',
  required: ['request_id', 'reservation_id', 'room_no', 'category', 'description', 'priority', 'status', 'created_at', 'updated_at'],
  properties: {
    request_id: { bsonType: 'string', description: 'Unique service request identifier (e.g. SR1001)' },
    reservation_id: { bsonType: ['int', 'double', 'long'], minimum: 1 },
    room_no: { bsonType: ['int', 'double', 'long'], minimum: 1 },
    category: { enum: ['Housekeeping', 'Room Service', 'Maintenance', 'Concierge', 'Laundry', 'IT Support'] },
    description: { bsonType: 'string', minLength: 3, maxLength: 500 },
    priority: { enum: ['Low', 'Medium', 'High', 'Urgent'] },
    status: { enum: ['Pending', 'In Progress', 'Completed', 'Cancelled'] },
    created_at: { bsonType: 'date' },
    updated_at: { bsonType: 'date' }
  }
};

let client = null;
let dbInstance = null;
let initialized = false;

function getMongoConfig() {
  return {
    uri: process.env.MONGODB_URI || DEFAULT_URI,
    dbName: process.env.MONGODB_DATABASE || DEFAULT_DB
  };
}

async function ensureServiceRequestsSetup(db) {
  const existing = await db.listCollections({ name: SERVICE_REQUESTS_COLLECTION }).toArray();
  if (existing.length === 0) {
    await db.createCollection(SERVICE_REQUESTS_COLLECTION, {
      validator: { $jsonSchema: SERVICE_REQUEST_SCHEMA },
      validationLevel: 'moderate'
    });
  }
  const col = db.collection(SERVICE_REQUESTS_COLLECTION);
  await col.createIndex({ request_id: 1 }, { unique: true, name: 'uq_service_request_id' });
  await col.createIndex(
    { status: 1, priority: 1, created_at: -1 },
    { name: 'idx_sr_status_priority_created' }
  );
  await col.createIndex(
    { room_no: 1, reservation_id: 1 },
    { name: 'idx_sr_room_reservation' }
  );
  return col;
}

async function connectMongo(overrideDbName) {
  const { uri, dbName } = getMongoConfig();
  const targetDb = overrideDbName || dbName;

  if (!client) {
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 3000,
      connectTimeoutMS: 3000
    });
    try {
      await client.connect();
    } catch (err) {
      client = null;
      dbInstance = null;
      initialized = false;
      const wrapped = new Error(`MongoDB connection unavailable (${err.message})`);
      wrapped.code = 'MONGODB_UNAVAILABLE';
      wrapped.status = 503;
      throw wrapped;
    }
  }

  const db = client.db(targetDb);
  if (!overrideDbName) {
    dbInstance = db;
    if (!initialized) {
      await ensureServiceRequestsSetup(db);
      initialized = true;
    }
  }
  return db;
}

async function getServiceRequestsCollection(overrideDbName) {
  const db = await connectMongo(overrideDbName);
  if (overrideDbName) {
    return ensureServiceRequestsSetup(db);
  }
  return db.collection(SERVICE_REQUESTS_COLLECTION);
}

async function checkMongoHealth() {
  const { dbName } = getMongoConfig();
  try {
    const db = await connectMongo();
    await db.command({ ping: 1 });
    return {
      status: 'connected',
      database: dbName,
      collection: SERVICE_REQUESTS_COLLECTION
    };
  } catch (err) {
    return {
      status: 'unavailable',
      database: dbName,
      error: err.message
    };
  }
}

async function closeMongo() {
  if (client) {
    await client.close();
  }
  client = null;
  dbInstance = null;
  initialized = false;
}

module.exports = {
  SERVICE_REQUESTS_COLLECTION,
  SERVICE_REQUEST_SCHEMA,
  getMongoConfig,
  ensureServiceRequestsSetup,
  connectMongo,
  getServiceRequestsCollection,
  checkMongoHealth,
  closeMongo
};
