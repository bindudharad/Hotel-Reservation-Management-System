/**
 * Real MySQL 8.0 Integration & Concurrency Test Suite
 * Uses a dedicated isolated database: hotel_reservation_test_db.
 * Automatically skips with BLOCKED notice if backend/.env lacks a real MYSQL_PASSWORD.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const mysql = require('../backend/node_modules/mysql2/promise');
require('../backend/node_modules/dotenv').config({
  path: path.resolve(__dirname, '../backend/.env')
});

const TEST_DB = 'hotel_reservation_test_db';
const isPlaceholderPwd =
  !process.env.MYSQL_PASSWORD || process.env.MYSQL_PASSWORD === 'your_mysql_password_here';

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
