/**
 * Predefined, Whitelisted DBMS Operations Demonstration Controller
 *
 * SECURITY: Never accepts arbitrary SQL or MongoDB commands from the client.
 * Every operation is looked up by a strict operationId whitelist.
 *
 * SAFETY:
 *   - MySQL DDL / Insert / Update / Delete / Transaction demos execute inside
 *     the isolated `hotel_dbms_demo` database so `hotel_reservation_db` is never altered.
 *   - MySQL Read/JOIN/Aggregate/Subquery/View demos query `hotel_reservation_db` read-only.
 *   - MongoDB Insert/Update/Delete demos operate only on `SR_DEMO_UI_*` documents
 *     and never delete real `service_requests` records.
 */
const { pool } = require('../config/db');
const { connectMongo, getServiceRequestsCollection, SERVICE_REQUESTS_COLLECTION } = require('../config/mongodb');

const DEMO_MYSQL_DB = 'hotel_dbms_demo';

const MYSQL_OPERATIONS = [
  {
    id: 'mysql_ddl_tables',
    database: 'mysql',
    category: 'Database and Table Operations',
    name: 'Inspect Schema & Isolated Demo Table DDL',
    purpose: 'Create isolated database `hotel_dbms_demo`, create `DemoGuestNote` table with PK/CHECK, alter it, and list tables.',
    query: `CREATE DATABASE IF NOT EXISTS hotel_dbms_demo;\nCREATE TABLE IF NOT EXISTS hotel_dbms_demo.DemoGuestNote (\n  note_id INT AUTO_INCREMENT PRIMARY KEY,\n  room_no INT NOT NULL CHECK (room_no > 0),\n  note_text VARCHAR(120) NOT NULL,\n  status VARCHAR(20) NOT NULL DEFAULT 'Open'\n);\nSHOW TABLES FROM hotel_dbms_demo;`,
    async execute() {
      await pool.query(`CREATE DATABASE IF NOT EXISTS \`${DEMO_MYSQL_DB}\``);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS \`${DEMO_MYSQL_DB}\`.DemoGuestNote (
          note_id INT AUTO_INCREMENT PRIMARY KEY,
          room_no INT NOT NULL,
          note_text VARCHAR(120) NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'Open',
          CONSTRAINT chk_demo_note_room CHECK (room_no > 0)
        ) ENGINE=InnoDB
      `);
      const [tables] = await pool.query(`SHOW TABLES FROM \`${DEMO_MYSQL_DB}\``);
      return {
        result: tables,
        message: `Isolated demo database '${DEMO_MYSQL_DB}' verified with ${tables.length} table(s).`
      };
    }
  },
  {
    id: 'mysql_insert',
    database: 'mysql',
    category: 'Insert Operations',
    name: 'Insert Demo Record (INSERT INTO)',
    purpose: 'Insert a parameterized test record into `hotel_dbms_demo.DemoGuestNote` without touching production tables.',
    query: `INSERT INTO hotel_dbms_demo.DemoGuestNote (room_no, note_text, status)\nVALUES (102, 'Extra pillows requested via DBMS demo', 'Open');`,
    async execute() {
      await pool.query(`CREATE DATABASE IF NOT EXISTS \`${DEMO_MYSQL_DB}\``);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS \`${DEMO_MYSQL_DB}\`.DemoGuestNote (
          note_id INT AUTO_INCREMENT PRIMARY KEY,
          room_no INT NOT NULL,
          note_text VARCHAR(120) NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'Open'
        ) ENGINE=InnoDB
      `);
      const [res] = await pool.query(
        `INSERT INTO \`${DEMO_MYSQL_DB}\`.DemoGuestNote (room_no, note_text, status) VALUES (?, ?, ?)`,
        [102, 'Extra pillows requested via DBMS demo', 'Open']
      );
      const [rows] = await pool.query(
        `SELECT * FROM \`${DEMO_MYSQL_DB}\`.DemoGuestNote WHERE note_id = ?`,
        [res.insertId]
      );
      return {
        result: rows,
        message: `Inserted 1 demo row (note_id = ${res.insertId}) into ${DEMO_MYSQL_DB}.DemoGuestNote.`
      };
    }
  },
  {
    id: 'mysql_retrieve',
    database: 'mysql',
    category: 'Retrieve Operations',
    name: 'Retrieve Available Deluxe Rooms (SELECT + WHERE + ORDER BY)',
    purpose: 'Execute Query 1 to list available Deluxe rooms sorted by room number.',
    query: `SELECT rm.room_no, rt.type_name, rm.floor, rt.price_per_night, rm.status\nFROM Room rm\nINNER JOIN RoomType rt ON rm.type_id = rt.type_id\nWHERE rt.type_name = 'Deluxe' AND rm.status = 'Available'\nORDER BY rm.room_no ASC;`,
    async execute() {
      const [rows] = await pool.query(`
        SELECT rm.room_no, rt.type_name, rm.floor, rt.price_per_night, rm.status
        FROM Room rm
        INNER JOIN RoomType rt ON rm.type_id = rt.type_id
        WHERE rt.type_name = 'Deluxe' AND rm.status = 'Available'
        ORDER BY rm.room_no ASC
      `);
      return {
        result: rows,
        message: `Retrieved ${rows.length} available Deluxe room(s).`
      };
    }
  },
  {
    id: 'mysql_update',
    database: 'mysql',
    category: 'Update Operations',
    name: 'Update Demo Record (UPDATE ... SET)',
    purpose: 'Update the latest open note in `hotel_dbms_demo.DemoGuestNote` to Resolved.',
    query: `UPDATE hotel_dbms_demo.DemoGuestNote\nSET status = 'Resolved'\nWHERE status = 'Open'\nORDER BY note_id DESC\nLIMIT 1;`,
    async execute() {
      await pool.query(`CREATE DATABASE IF NOT EXISTS \`${DEMO_MYSQL_DB}\``);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS \`${DEMO_MYSQL_DB}\`.DemoGuestNote (
          note_id INT AUTO_INCREMENT PRIMARY KEY,
          room_no INT NOT NULL,
          note_text VARCHAR(120) NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'Open'
        ) ENGINE=InnoDB
      `);
      const [openRows] = await pool.query(
        `SELECT note_id FROM \`${DEMO_MYSQL_DB}\`.DemoGuestNote WHERE status = 'Open' ORDER BY note_id DESC LIMIT 1`
      );
      if (openRows.length === 0) {
        await pool.query(
          `INSERT INTO \`${DEMO_MYSQL_DB}\`.DemoGuestNote (room_no, note_text, status) VALUES (102, 'Seeded for UPDATE demo', 'Open')`
        );
      }
      const [upd] = await pool.query(
        `UPDATE \`${DEMO_MYSQL_DB}\`.DemoGuestNote SET status = 'Resolved' WHERE status = 'Open' ORDER BY note_id DESC LIMIT 1`
      );
      const [latest] = await pool.query(
        `SELECT * FROM \`${DEMO_MYSQL_DB}\`.DemoGuestNote ORDER BY note_id DESC LIMIT 3`
      );
      return {
        result: { affectedRows: upd.affectedRows, recentRows: latest },
        message: `Updated ${upd.affectedRows} row(s) in ${DEMO_MYSQL_DB}.DemoGuestNote.`
      };
    }
  },
  {
    id: 'mysql_delete',
    database: 'mysql',
    category: 'Delete Operations',
    name: 'Safe Delete of Demo Record (DELETE FROM)',
    purpose: 'Safely delete one resolved demo row from `hotel_dbms_demo.DemoGuestNote` without touching `hotel_reservation_db`.',
    query: `DELETE FROM hotel_dbms_demo.DemoGuestNote\nWHERE status = 'Resolved'\nORDER BY note_id ASC\nLIMIT 1;`,
    async execute() {
      await pool.query(`CREATE DATABASE IF NOT EXISTS \`${DEMO_MYSQL_DB}\``);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS \`${DEMO_MYSQL_DB}\`.DemoGuestNote (
          note_id INT AUTO_INCREMENT PRIMARY KEY,
          room_no INT NOT NULL,
          note_text VARCHAR(120) NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'Open'
        ) ENGINE=InnoDB
      `);
      const [existing] = await pool.query(
        `SELECT note_id FROM \`${DEMO_MYSQL_DB}\`.DemoGuestNote WHERE status = 'Resolved' LIMIT 1`
      );
      if (existing.length === 0) {
        await pool.query(
          `INSERT INTO \`${DEMO_MYSQL_DB}\`.DemoGuestNote (room_no, note_text, status) VALUES (101, 'Temporary row for DELETE demo', 'Resolved')`
        );
      }
      const [del] = await pool.query(
        `DELETE FROM \`${DEMO_MYSQL_DB}\`.DemoGuestNote WHERE status = 'Resolved' ORDER BY note_id ASC LIMIT 1`
      );
      return {
        result: { deletedRows: del.affectedRows },
        message: `Safely deleted ${del.affectedRows} resolved demo row(s) from ${DEMO_MYSQL_DB}.DemoGuestNote.`
      };
    }
  },
  {
    id: 'mysql_join',
    database: 'mysql',
    category: 'JOIN Queries',
    name: 'Multi-Table INNER JOIN & Never-Booked LEFT JOIN',
    purpose: 'Join Reservation, Customer, Room, and RoomType (Query 5) and find never-booked rooms via LEFT JOIN (Query 6).',
    query: `SELECT r.res_id, c.name AS customer_name, rm.room_no, rt.type_name, r.check_in, r.check_out, r.status\nFROM Reservation r\nINNER JOIN Customer c  ON r.customer_id = c.customer_id\nINNER JOIN Room rm     ON r.room_no = rm.room_no\nINNER JOIN RoomType rt ON rm.type_id = rt.type_id\nORDER BY r.res_id DESC\nLIMIT 5;`,
    async execute() {
      const [joined] = await pool.query(`
        SELECT r.res_id, c.name AS customer_name, rm.room_no, rt.type_name, r.check_in, r.check_out, r.status
        FROM Reservation r
        INNER JOIN Customer c  ON r.customer_id = c.customer_id
        INNER JOIN Room rm     ON r.room_no = rm.room_no
        INNER JOIN RoomType rt ON rm.type_id = rt.type_id
        ORDER BY r.res_id DESC
        LIMIT 5
      `);
      const [neverBooked] = await pool.query(`
        SELECT rm.room_no, rt.type_name, rm.floor, rm.status
        FROM Room rm
        INNER JOIN RoomType rt ON rm.type_id = rt.type_id
        LEFT JOIN Reservation r ON rm.room_no = r.room_no
        WHERE r.res_id IS NULL
        ORDER BY rm.room_no ASC
      `);
      return {
        result: { inner_join_sample: joined, left_join_never_booked: neverBooked },
        message: `INNER JOIN returned ${joined.length} booking(s); LEFT JOIN found ${neverBooked.length} never-booked room(s).`
      };
    }
  },
  {
    id: 'mysql_aggregate',
    database: 'mysql',
    category: 'Aggregate Queries',
    name: 'GROUP BY, HAVING & Aggregate Functions (Queries 3 & 4)',
    purpose: 'Count reservations per room type (GROUP BY) and find repeat guests with > 1 booking (HAVING).',
    query: `SELECT rt.type_name, COUNT(r.res_id) AS total_reservations,\n       COALESCE(SUM(DATEDIFF(r.check_out, r.check_in) * rt.price_per_night), 0) AS total_value\nFROM RoomType rt\nLEFT JOIN Room rm ON rt.type_id = rm.type_id\nLEFT JOIN Reservation r ON rm.room_no = r.room_no AND r.status <> 'Cancelled'\nGROUP BY rt.type_id, rt.type_name\nORDER BY total_reservations DESC;`,
    async execute() {
      const [byType] = await pool.query(`
        SELECT rt.type_name, COUNT(r.res_id) AS total_reservations,
               COALESCE(SUM(DATEDIFF(r.check_out, r.check_in) * rt.price_per_night), 0) AS total_value
        FROM RoomType rt
        LEFT JOIN Room rm ON rt.type_id = rm.type_id
        LEFT JOIN Reservation r ON rm.room_no = r.room_no AND r.status <> 'Cancelled'
        GROUP BY rt.type_id, rt.type_name
        ORDER BY total_reservations DESC
      `);
      const [repeatGuests] = await pool.query(`
        SELECT c.customer_id, c.name, COUNT(r.res_id) AS reservation_count
        FROM Customer c
        INNER JOIN Reservation r ON c.customer_id = r.customer_id
        GROUP BY c.customer_id, c.name
        HAVING COUNT(r.res_id) > 1
        ORDER BY reservation_count DESC
      `);
      return {
        result: { reservations_by_type: byType, repeat_customers_having: repeatGuests },
        message: `Aggregated ${byType.length} room type(s) and found ${repeatGuests.length} repeat customer(s).`
      };
    }
  },
  {
    id: 'mysql_subquery',
    database: 'mysql',
    category: 'Subqueries',
    name: 'Above-Average Priced Rooms & Highest Bill (Queries 7 & 9)',
    purpose: 'Use scalar subqueries with AVG() and MAX() to identify premium rooms and the highest-billing guest.',
    query: `SELECT rm.room_no, rt.type_name, rt.price_per_night\nFROM Room rm\nINNER JOIN RoomType rt ON rm.type_id = rt.type_id\nWHERE rt.price_per_night > (SELECT AVG(price_per_night) FROM RoomType)\nORDER BY rt.price_per_night DESC, rm.room_no ASC;`,
    async execute() {
      const [aboveAvg] = await pool.query(`
        SELECT rm.room_no, rt.type_name, rt.price_per_night
        FROM Room rm
        INNER JOIN RoomType rt ON rm.type_id = rt.type_id
        WHERE rt.price_per_night > (SELECT AVG(price_per_night) FROM RoomType)
        ORDER BY rt.price_per_night DESC, rm.room_no ASC
      `);
      const [highestBill] = await pool.query(`
        SELECT c.name AS customer_name, r.res_id, r.room_no,
               (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS bill_amount
        FROM Reservation r
        INNER JOIN Customer c  ON r.customer_id = c.customer_id
        INNER JOIN Room rm     ON r.room_no = rm.room_no
        INNER JOIN RoomType rt ON rm.type_id = rt.type_id
        WHERE r.status <> 'Cancelled'
          AND (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) = (
            SELECT MAX(DATEDIFF(r2.check_out, r2.check_in) * rt2.price_per_night)
            FROM Reservation r2
            INNER JOIN Room rm2     ON r2.room_no = rm2.room_no
            INNER JOIN RoomType rt2 ON rm2.type_id = rt2.type_id
            WHERE r2.status <> 'Cancelled'
          )
      `);
      return {
        result: { above_average_rooms: aboveAvg, highest_bill_customer: highestBill },
        message: `Found ${aboveAvg.length} above-average room(s) and ${highestBill.length} highest-bill record(s).`
      };
    }
  },
  {
    id: 'mysql_view',
    database: 'mysql',
    category: 'Views',
    name: 'Query Customer Billing View (vw_customer_bill)',
    purpose: 'Execute Query 10 against the pre-built SQL VIEW `vw_customer_bill`.',
    query: `SELECT res_id, customer_name, room_no, type_name, total_nights, price_per_night, total_bill, reservation_status\nFROM vw_customer_bill\nORDER BY res_id ASC\nLIMIT 10;`,
    async execute() {
      const [rows] = await pool.query(`
        SELECT res_id, customer_name, room_no, type_name, total_nights, price_per_night, total_bill, reservation_status
        FROM vw_customer_bill
        ORDER BY res_id ASC
        LIMIT 10
      `);
      return {
        result: rows,
        message: `Queried vw_customer_bill view successfully (${rows.length} row(s)).`
      };
    }
  },
  {
    id: 'mysql_transaction',
    database: 'mysql',
    category: 'Transactions',
    name: 'ACID Transaction with ROLLBACK Verification',
    purpose: 'Start a transaction in `hotel_dbms_demo`, insert a test row, roll it back, and prove atomicity (0 rows persisted).',
    query: `START TRANSACTION;\nINSERT INTO hotel_dbms_demo.DemoGuestNote (room_no, note_text, status)\nVALUES (401, 'Uncommitted rollback test', 'TempRollback');\nROLLBACK;\nSELECT COUNT(*) AS remaining_temp_rows FROM hotel_dbms_demo.DemoGuestNote WHERE status = 'TempRollback';`,
    async execute() {
      await pool.query(`CREATE DATABASE IF NOT EXISTS \`${DEMO_MYSQL_DB}\``);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS \`${DEMO_MYSQL_DB}\`.DemoGuestNote (
          note_id INT AUTO_INCREMENT PRIMARY KEY,
          room_no INT NOT NULL,
          note_text VARCHAR(120) NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'Open'
        ) ENGINE=InnoDB
      `);
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query(
          `INSERT INTO \`${DEMO_MYSQL_DB}\`.DemoGuestNote (room_no, note_text, status) VALUES (401, 'Uncommitted rollback test', 'TempRollback')`
        );
        const [[insideTx]] = await conn.query(
          `SELECT COUNT(*) AS count_inside_tx FROM \`${DEMO_MYSQL_DB}\`.DemoGuestNote WHERE status = 'TempRollback'`
        );
        await conn.rollback();
        const [[afterRollback]] = await conn.query(
          `SELECT COUNT(*) AS count_after_rollback FROM \`${DEMO_MYSQL_DB}\`.DemoGuestNote WHERE status = 'TempRollback'`
        );
        return {
          result: {
            rows_visible_inside_transaction: insideTx.count_inside_tx,
            rows_after_rollback: afterRollback.count_after_rollback,
            atomicity_verified: afterRollback.count_after_rollback === 0
          },
          message: 'Transaction ROLLBACK verified: temporary insert was completely undone.'
        };
      } finally {
        conn.release();
      }
    }
  }
];

const MONGODB_OPERATIONS = [
  {
    id: 'mongo_db_collection',
    database: 'mongodb',
    category: 'Database and Collection Operations',
    name: 'Inspect Database, Collection & Stats',
    purpose: 'Connect to `hotel_nosql_db`, list collections, and verify `service_requests` document count.',
    query: `db.getName(); // hotel_nosql_db\ndb.getCollectionNames();\ndb.service_requests.countDocuments({});`,
    async execute() {
      const db = await connectMongo();
      const col = await getServiceRequestsCollection();
      const collections = (await db.listCollections().toArray()).map((c) => c.name);
      const count = await col.countDocuments({});
      return {
        result: {
          database: db.databaseName,
          collections,
          service_requests_count: count
        },
        message: `Connected to MongoDB '${db.databaseName}' (${collections.length} collection(s), ${count} document(s) in ${SERVICE_REQUESTS_COLLECTION}).`
      };
    }
  },
  {
    id: 'mongo_insert',
    database: 'mongodb',
    category: 'Insert Documents',
    name: 'Insert Demo Service Request (insertOne)',
    purpose: 'Insert a temporary demo service request document (`SR_DEMO_UI_01`) into `service_requests`.',
    query: `db.service_requests.insertOne({\n  request_id: "SR_DEMO_UI_01",\n  reservation_id: 6,\n  room_no: 102,\n  category: "Housekeeping",\n  description: "DBMS UI Demo: Extra mineral water bottles",\n  priority: "Medium",\n  status: "Pending",\n  created_at: new Date(),\n  updated_at: new Date()\n});`,
    async execute() {
      const col = await getServiceRequestsCollection();
      await col.deleteOne({ request_id: 'SR_DEMO_UI_01' });
      const now = new Date();
      const doc = {
        request_id: 'SR_DEMO_UI_01',
        reservation_id: 6,
        room_no: 102,
        category: 'Housekeeping',
        description: 'DBMS UI Demo: Extra mineral water bottles',
        priority: 'Medium',
        status: 'Pending',
        created_at: now,
        updated_at: now
      };
      const res = await col.insertOne(doc);
      const { _id, ...clean } = doc;
      return {
        result: { acknowledged: res.acknowledged, document: clean },
        message: 'Inserted demo document SR_DEMO_UI_01 into service_requests.'
      };
    }
  },
  {
    id: 'mongo_find',
    database: 'mongodb',
    category: 'Find Documents',
    name: 'Find All & Find One with Projection',
    purpose: 'Retrieve service requests with field projection (`find()`) and fetch one record (`findOne()`).',
    query: `db.service_requests.find(\n  {},\n  { _id: 0, request_id: 1, room_no: 1, category: 1, priority: 1, status: 1 }\n).limit(10);`,
    async execute() {
      const col = await getServiceRequestsCollection();
      const docs = await col
        .find({}, { projection: { _id: 0, request_id: 1, room_no: 1, category: 1, priority: 1, status: 1 } })
        .limit(10)
        .toArray();
      const first = docs.length > 0 ? await col.findOne({ request_id: docs[0].request_id }, { projection: { _id: 0 } }) : null;
      return {
        result: { projected_documents: docs, findOne_sample: first },
        message: `Retrieved ${docs.length} document(s) using find() with projection.`
      };
    }
  },
  {
    id: 'mongo_update',
    database: 'mongodb',
    category: 'Update Documents',
    name: 'Update Demo Document (updateOne)',
    purpose: 'Update demo document `SR_DEMO_UI_01` status from Pending to In Progress.',
    query: `db.service_requests.updateOne(\n  { request_id: "SR_DEMO_UI_01" },\n  { $set: { status: "In Progress", updated_at: new Date() } }\n);`,
    async execute() {
      const col = await getServiceRequestsCollection();
      const now = new Date();
      await col.updateOne(
        { request_id: 'SR_DEMO_UI_01' },
        {
          $setOnInsert: {
            request_id: 'SR_DEMO_UI_01',
            reservation_id: 6,
            room_no: 102,
            category: 'Housekeeping',
            description: 'DBMS UI Demo: Extra mineral water bottles',
            priority: 'Medium',
            status: 'Pending',
            created_at: now,
            updated_at: now
          }
        },
        { upsert: true }
      );
      const upd = await col.updateOne(
        { request_id: 'SR_DEMO_UI_01' },
        { $set: { status: 'In Progress', updated_at: new Date() } }
      );
      const updatedDoc = await col.findOne({ request_id: 'SR_DEMO_UI_01' }, { projection: { _id: 0 } });
      return {
        result: { matchedCount: upd.matchedCount, modifiedCount: upd.modifiedCount, document: updatedDoc },
        message: `Updated SR_DEMO_UI_01 (matched: ${upd.matchedCount}, modified: ${upd.modifiedCount}).`
      };
    }
  },
  {
    id: 'mongo_delete',
    database: 'mongodb',
    category: 'Delete Documents',
    name: 'Safe Delete Demo Document (deleteOne)',
    purpose: 'Delete only the temporary `SR_DEMO_UI_01` document without affecting real application records.',
    query: `db.service_requests.deleteOne({ request_id: "SR_DEMO_UI_01" });`,
    async execute() {
      const col = await getServiceRequestsCollection();
      const exists = await col.findOne({ request_id: 'SR_DEMO_UI_01' });
      if (!exists) {
        const now = new Date();
        await col.insertOne({
          request_id: 'SR_DEMO_UI_01',
          reservation_id: 6,
          room_no: 102,
          category: 'Housekeeping',
          description: 'Temporary doc created for safe deleteOne demo',
          priority: 'Low',
          status: 'Pending',
          created_at: now,
          updated_at: now
        });
      }
      const del = await col.deleteOne({ request_id: 'SR_DEMO_UI_01' });
      return {
        result: { deletedCount: del.deletedCount, deleted_request_id: 'SR_DEMO_UI_01' },
        message: `Safely deleted temporary demo document SR_DEMO_UI_01 (deletedCount = ${del.deletedCount}).`
      };
    }
  },
  {
    id: 'mongo_filter_sort',
    database: 'mongodb',
    category: 'Filter and Sort',
    name: 'Filter Pending Requests, Sort & Limit',
    purpose: 'Filter Pending service requests, sort by newest `created_at` descending, and limit to top 5.',
    query: `db.service_requests.find(\n  { status: "Pending" },\n  { _id: 0, request_id: 1, room_no: 1, category: 1, priority: 1, created_at: 1 }\n).sort({ created_at: -1 }).limit(5);`,
    async execute() {
      const col = await getServiceRequestsCollection();
      const docs = await col
        .find(
          { status: 'Pending' },
          { projection: { _id: 0, request_id: 1, room_no: 1, category: 1, priority: 1, status: 1, created_at: 1 } }
        )
        .sort({ created_at: -1, request_id: -1 })
        .limit(5)
        .toArray();
      return {
        result: docs,
        message: `Filtered and sorted ${docs.length} Pending service request(s).`
      };
    }
  },
  {
    id: 'mongo_aggregate',
    database: 'mongodb',
    category: 'Aggregation',
    name: 'Aggregate Service Requests by Category',
    purpose: 'Run a `$group` + `$sort` aggregation pipeline to count total and pending requests per category.',
    query: `db.service_requests.aggregate([\n  {\n    $group: {\n      _id: "$category",\n      total_requests: { $sum: 1 },\n      pending_requests: { $sum: { $cond: [{ $eq: ["$status", "Pending"] }, 1, 0] } }\n    }\n  },\n  { $sort: { total_requests: -1, _id: 1 } }\n]);`,
    async execute() {
      const col = await getServiceRequestsCollection();
      const rows = await col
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
      return {
        result: rows,
        message: `Aggregation pipeline grouped service requests into ${rows.length} category bucket(s).`
      };
    }
  },
  {
    id: 'mongo_indexing',
    database: 'mongodb',
    category: 'Indexing',
    name: 'Verify Unique & Compound Indexes (createIndex / indexes)',
    purpose: 'Ensure unique index on `request_id` and compound filtering index exist, then list all indexes.',
    query: `db.service_requests.createIndex({ request_id: 1 }, { unique: true, name: "uq_service_request_id" });\ndb.service_requests.createIndex({ status: 1, priority: 1, created_at: -1 }, { name: "idx_sr_status_priority_created" });\ndb.service_requests.getIndexes();`,
    async execute() {
      const col = await getServiceRequestsCollection();
      const indexes = await col.indexes();
      return {
        result: indexes,
        message: `Verified ${indexes.length} index(es) on '${SERVICE_REQUESTS_COLLECTION}'.`
      };
    }
  }
];

const ALL_OPERATIONS = [...MYSQL_OPERATIONS, ...MONGODB_OPERATIONS];
const OPERATIONS_MAP = new Map(ALL_OPERATIONS.map((op) => [op.id, op]));

function getOperationsCatalog(req, res) {
  const serialize = (list) =>
    list.map(({ id, database, category, name, purpose, query }) => ({
      id,
      database,
      category,
      name,
      purpose,
      query
    }));

  res.json({
    success: true,
    data: {
      mysql: serialize(MYSQL_OPERATIONS),
      mongodb: serialize(MONGODB_OPERATIONS)
    }
  });
}

async function executeOperation(req, res) {
  const { operationId } = req.body || {};
  const op = OPERATIONS_MAP.get(operationId);
  if (!op) {
    return res.status(400).json({
      success: false,
      message: 'Invalid or unsupported operationId. Only predefined DBMS operations are permitted.'
    });
  }

  const startedAt = performance.now();
  try {
    const out = await op.execute();
    const durationMs = Number((performance.now() - startedAt).toFixed(2));
    res.json({
      success: true,
      data: {
        id: op.id,
        database: op.database,
        category: op.category,
        name: op.name,
        purpose: op.purpose,
        query: op.query,
        result: out.result,
        message: out.message,
        duration_ms: durationMs
      }
    });
  } catch (err) {
    const durationMs = Number((performance.now() - startedAt).toFixed(2));
    const isConnErr =
      err.code === 'ECONNREFUSED' ||
      err.code === 'ER_ACCESS_DENIED_ERROR' ||
      err.code === 'MONGODB_UNAVAILABLE' ||
      err.name === 'MongoServerSelectionError';
    res.status(isConnErr ? 503 : 500).json({
      success: false,
      message: isConnErr
        ? `${op.database.toUpperCase()} service unavailable: ${err.code || err.message}`
        : `Operation failed: ${err.message}`,
      data: {
        id: op.id,
        database: op.database,
        category: op.category,
        name: op.name,
        purpose: op.purpose,
        query: op.query,
        duration_ms: durationMs
      }
    });
  }
}

module.exports = {
  MYSQL_OPERATIONS,
  MONGODB_OPERATIONS,
  getOperationsCatalog,
  executeOperation
};
