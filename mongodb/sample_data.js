/**
 * Idempotent Sample Data for MongoDB `service_requests` collection
 * Database: hotel_nosql_db
 *
 * Linked logically to MySQL Reservation & Room records (reservation_id, room_no)
 * without duplicating relational hotel entities.
 */

function getSampleServiceRequests() {
  const now = new Date();
  const hoursAgo = (h) => new Date(now.getTime() - h * 60 * 60 * 1000);

  return [
    {
      request_id: 'SR1001',
      reservation_id: 6,
      room_no: 102,
      category: 'Housekeeping',
      description: 'Request for extra towels and hypoallergenic pillows',
      priority: 'Medium',
      status: 'Pending',
      created_at: hoursAgo(5),
      updated_at: hoursAgo(5)
    },
    {
      request_id: 'SR1002',
      reservation_id: 7,
      room_no: 202,
      category: 'Room Service',
      description: 'South Indian breakfast tray for two guests at 8:00 AM',
      priority: 'High',
      status: 'In Progress',
      created_at: hoursAgo(3),
      updated_at: hoursAgo(2)
    },
    {
      request_id: 'SR1003',
      reservation_id: 9,
      room_no: 302,
      category: 'Concierge',
      description: 'Arrange airport pickup sedan from Kempegowda International Airport',
      priority: 'Medium',
      status: 'Pending',
      created_at: hoursAgo(10),
      updated_at: hoursAgo(10)
    },
    {
      request_id: 'SR1004',
      reservation_id: 6,
      room_no: 102,
      category: 'IT Support',
      description: 'Assist with connecting laptop to high-speed conference Wi-Fi',
      priority: 'Low',
      status: 'Completed',
      created_at: hoursAgo(18),
      updated_at: hoursAgo(16)
    },
    {
      request_id: 'SR1005',
      reservation_id: 7,
      room_no: 202,
      category: 'Laundry',
      description: 'Express pressing for two formal suits before 6:00 PM',
      priority: 'Urgent',
      status: 'Pending',
      created_at: hoursAgo(1),
      updated_at: hoursAgo(1)
    }
  ];
}

async function seedSampleServiceRequests(collection) {
  const docs = getSampleServiceRequests();
  let inserted = 0;
  let existing = 0;

  for (const doc of docs) {
    const res = await collection.updateOne(
      { request_id: doc.request_id },
      { $setOnInsert: doc },
      { upsert: true }
    );
    if (res.upsertedCount > 0) inserted += 1;
    else existing += 1;
  }

  return { inserted, existing, totalSeedDocs: docs.length };
}

module.exports = {
  getSampleServiceRequests,
  seedSampleServiceRequests
};
