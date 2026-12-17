/**
 * Hotel Reservation Management System — MongoDB Operations Demonstration
 * Database: hotel_nosql_db
 * Collection: service_requests
 *
 * Demonstrates all 14 required MongoDB operations safely and idempotently:
 *   1. insertOne()       8. limit()
 *   2. insertMany()      9. updateOne()
 *   3. find()           10. updateMany()
 *   4. findOne()        11. deleteOne()
 *   5. Projection       12. countDocuments()
 *   6. Filtering        13. aggregate()
 *   7. sort()           14. createIndex()
 *
 * SAFETY:
 *   - Uses dedicated demo request_ids (`SR_DEMO_01`..`SR_DEMO_03`) for insert/update/delete
 *     so real application records (`SR1001`..) are NEVER deleted during demonstrations.
 *   - Idempotent: cleans up only its own `SR_DEMO_*` records before inserting so repeated
 *     runs never fail with duplicate key errors.
 *
 * Usage:
 *   node mongodb/operations_demo.js
 */
const {
  connectMongo,
  ensureServiceRequestsSetup,
  closeMongo
} = require('./connection');
const { seedSampleServiceRequests } = require('./sample_data');

async function runMongoOperationsDemo() {
  const db = await connectMongo();
  const col = await ensureServiceRequestsSetup(db);

  // Ensure baseline application sample documents exist (upsert, never duplicates)
  const seedSummary = await seedSampleServiceRequests(col);
  console.log('Seed summary (real sample docs preserved):', seedSummary);

  // Clean up any leftover demo-only records from an earlier run
  await col.deleteMany({ request_id: { $regex: /^SR_DEMO_/ } });

  const now = new Date();
  const results = {};

  // 1. createIndex() — Create unique and compound filtering indexes
  const idxUnique = await col.createIndex(
    { request_id: 1 },
    { unique: true, name: 'uq_service_request_id' }
  );
  const idxFilter = await col.createIndex(
    { status: 1, priority: 1, created_at: -1 },
    { name: 'idx_sr_status_priority_created' }
  );
  results.createIndex = { uniqueIndex: idxUnique, filterIndex: idxFilter };
  console.log('\n1. createIndex():', results.createIndex);

  // 2. insertOne() — Insert a single guest service request document
  const singleDoc = {
    request_id: 'SR_DEMO_01',
    reservation_id: 6,
    room_no: 102,
    category: 'Housekeeping',
    description: 'Demo: Deliver extra mineral water bottles',
    priority: 'Medium',
    status: 'Pending',
    created_at: now,
    updated_at: now
  };
  const insertOneRes = await col.insertOne(singleDoc);
  results.insertOne = { acknowledged: insertOneRes.acknowledged, request_id: singleDoc.request_id };
  console.log('\n2. insertOne():', results.insertOne);

  // 3. insertMany() — Insert multiple service request documents in one batch
  const batchDocs = [
    {
      request_id: 'SR_DEMO_02',
      reservation_id: 7,
      room_no: 202,
      category: 'Room Service',
      description: 'Demo: Evening filter coffee and snacks',
      priority: 'Low',
      status: 'Pending',
      created_at: now,
      updated_at: now
    },
    {
      request_id: 'SR_DEMO_03',
      reservation_id: 9,
      room_no: 302,
      category: 'Maintenance',
      description: 'Demo: Check balcony door latch alignment',
      priority: 'High',
      status: 'Pending',
      created_at: now,
      updated_at: now
    }
  ];
  const insertManyRes = await col.insertMany(batchDocs);
  results.insertMany = { acknowledged: insertManyRes.acknowledged, insertedCount: insertManyRes.insertedCount };
  console.log('\n3. insertMany():', results.insertMany);

  // 4. find() — Retrieve all service requests
  const allDocs = await col.find({}).toArray();
  results.find = { totalReturned: allDocs.length };
  console.log(`\n4. find(): Returned ${allDocs.length} document(s)`);

  // 5. findOne() — Retrieve a single service request by unique request_id
  const oneDoc = await col.findOne({ request_id: 'SR_DEMO_01' });
  results.findOne = oneDoc
    ? { request_id: oneDoc.request_id, room_no: oneDoc.room_no, category: oneDoc.category, status: oneDoc.status }
    : null;
  console.log('\n5. findOne():', results.findOne);

  // 6. Projection — Return only specific fields (exclude _id)
  const projectedDocs = await col
    .find({}, { projection: { _id: 0, request_id: 1, room_no: 1, category: 1, priority: 1, status: 1 } })
    .toArray();
  results.projection = projectedDocs.slice(0, 5);
  console.log('\n6. Projection (first 5):', results.projection);

  // 7. Filtering — Find Pending requests with High or Urgent priority
  const filteredDocs = await col
    .find(
      { status: 'Pending', priority: { $in: ['High', 'Urgent'] } },
      { projection: { _id: 0, request_id: 1, room_no: 1, priority: 1, status: 1 } }
    )
    .toArray();
  results.filtering = filteredDocs;
  console.log('\n7. Filtering (Pending & High/Urgent):', results.filtering);

  // 8. sort() & 9. limit() — Latest 3 requests sorted by created_at descending
  const sortedLimitedDocs = await col
    .find({}, { projection: { _id: 0, request_id: 1, room_no: 1, category: 1, created_at: 1 } })
    .sort({ created_at: -1, request_id: -1 })
    .limit(3)
    .toArray();
  results.sortAndLimit = sortedLimitedDocs;
  console.log('\n8 & 9. sort() + limit(3):', results.sortAndLimit);

  // 10. updateOne() — Update one demo request status to In Progress
  const updateOneRes = await col.updateOne(
    { request_id: 'SR_DEMO_01' },
    { $set: { status: 'In Progress', updated_at: new Date() } }
  );
  results.updateOne = { matchedCount: updateOneRes.matchedCount, modifiedCount: updateOneRes.modifiedCount };
  console.log('\n10. updateOne():', results.updateOne);

  // 11. updateMany() — Mark remaining Pending demo requests as Completed
  const updateManyRes = await col.updateMany(
    { request_id: { $in: ['SR_DEMO_02', 'SR_DEMO_03'] }, status: 'Pending' },
    { $set: { status: 'Completed', updated_at: new Date() } }
  );
  results.updateMany = { matchedCount: updateManyRes.matchedCount, modifiedCount: updateManyRes.modifiedCount };
  console.log('\n11. updateMany():', results.updateMany);

  // 12. countDocuments() — Count total and pending requests
  const totalCount = await col.countDocuments({});
  const pendingCount = await col.countDocuments({ status: 'Pending' });
  results.countDocuments = { totalCount, pendingCount };
  console.log('\n12. countDocuments():', results.countDocuments);

  // 13. aggregate() — Group service requests by category with counts
  const aggByCategory = await col
    .aggregate([
      {
        $group: {
          _id: '$category',
          total_requests: { $sum: 1 },
          pending_requests: {
            $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] }
          }
        }
      },
      { $sort: { total_requests: -1, _id: 1 } }
    ])
    .toArray();
  results.aggregate = aggByCategory;
  console.log('\n13. aggregate() by category:', results.aggregate);

  // 14. deleteOne() — Safely delete only a temporary demo document (never real app records)
  const deleteOneRes = await col.deleteOne({ request_id: 'SR_DEMO_01' });
  results.deleteOne = { deletedCount: deleteOneRes.deletedCount };
  console.log('\n14. deleteOne(SR_DEMO_01):', results.deleteOne);

  // Cleanup remaining demo-only documents so collection stays clean
  await col.deleteMany({ request_id: { $regex: /^SR_DEMO_/ } });

  return results;
}

if (require.main === module) {
  runMongoOperationsDemo()
    .then(() => {
      console.log('\nAll 14 MongoDB operations completed successfully.');
      return closeMongo();
    })
    .catch((err) => {
      console.error('MongoDB demo error:', err.message);
      closeMongo().finally(() => process.exit(1));
    });
}

module.exports = { runMongoOperationsDemo };
