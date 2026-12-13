/**
 * Utility script to set up schema/seed or execute all 10 required SQL queries + bonus query
 * against MySQL 8.x and save actual outputs to database/query_results/.
 *
 * Usage:
 *   node database/run_all_queries.js --setup   (runs schema.sql + seed.sql)
 *   node database/run_all_queries.js           (runs queries 1-10 + bonus and saves outputs)
 */
const fs = require('fs');
const path = require('path');

// Resolve mysql2 and dotenv from backend/node_modules
const backendModules = path.resolve(__dirname, '../backend/node_modules');
const mysql = require(path.join(backendModules, 'mysql2/promise'));
require(path.join(backendModules, 'dotenv')).config({
  path: path.resolve(__dirname, '../backend/.env')
});

const RESULTS_DIR = path.resolve(__dirname, 'query_results');

function formatTable(rows) {
  if (!rows || rows.length === 0) return '(0 rows returned)\n';
  const cols = Object.keys(rows[0]);
  const widths = cols.map((c) =>
    Math.max(c.length, ...rows.map((r) => String(r[c] ?? 'NULL').length))
  );
  const sep = '+' + widths.map((w) => '-'.repeat(w + 2)).join('+') + '+';
  const header = '|' + cols.map((c, i) => ` ${c.padEnd(widths[i])} `).join('|') + '|';
  const body = rows.map(
    (r) => '|' + cols.map((c, i) => ` ${String(r[c] ?? 'NULL').padEnd(widths[i])} `).join('|') + '|'
  );
  return [sep, header, sep, ...body, sep, `(${rows.length} row(s))`].join('\n') + '\n';
}

async function main() {
  const isSetup = process.argv.includes('--setup');
  const host = process.env.MYSQL_HOST || 'localhost';
  const isLocalHost = host === 'localhost' || host === '127.0.0.1';
  const conn = await mysql.createConnection({
    host,
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    ssl: process.env.MYSQL_SSL_CA
      ? { ca: fs.readFileSync(path.resolve(process.env.MYSQL_SSL_CA), 'utf8'), rejectUnauthorized: true }
      : { rejectUnauthorized: !isLocalHost },
    multipleStatements: true,
    dateStrings: true
  });

  try {
    if (isSetup) {
      const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
      const seedSql = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');
      await conn.query(schemaSql);
      console.log('Executed schema.sql successfully.');
      await conn.query(seedSql);
      console.log('Executed seed.sql successfully.');
      return;
    }

    await conn.query(`USE \`${process.env.MYSQL_DATABASE || 'hotel_reservation_db'}\``);
    fs.mkdirSync(RESULTS_DIR, { recursive: true });

    const namedQueries = [
      {
        file: 'query_01.txt',
        title: 'Query 1: Available Deluxe Rooms Sorted by Room Number',
        sql: `SELECT rm.room_no, rt.type_name, rm.floor, rt.price_per_night, rm.status
              FROM Room rm INNER JOIN RoomType rt ON rm.type_id = rt.type_id
              WHERE rt.type_name = 'Deluxe' AND rm.status = 'Available'
              ORDER BY rm.room_no ASC;`
      },
      {
        file: 'query_02.txt',
        title: 'Query 2: Bill for Every Reservation',
        sql: `SELECT r.res_id, c.name AS customer_name, r.room_no, rt.type_name,
                     r.check_in, r.check_out,
                     DATEDIFF(r.check_out, r.check_in) AS nights,
                     rt.price_per_night,
                     (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS bill_amount,
                     r.status
              FROM Reservation r
              INNER JOIN Customer c ON r.customer_id = c.customer_id
              INNER JOIN Room rm ON r.room_no = rm.room_no
              INNER JOIN RoomType rt ON rm.type_id = rt.type_id
              ORDER BY r.res_id ASC;`
      },
      {
        file: 'query_03.txt',
        title: 'Query 3: Number of Reservations per Room Type (GROUP BY)',
        sql: `SELECT rt.type_id, rt.type_name, COUNT(r.res_id) AS total_reservations
              FROM RoomType rt
              LEFT JOIN Room rm ON rt.type_id = rm.type_id
              LEFT JOIN Reservation r ON rm.room_no = r.room_no
              GROUP BY rt.type_id, rt.type_name
              ORDER BY total_reservations DESC, rt.type_name ASC;`
      },
      {
        file: 'query_04.txt',
        title: 'Query 4: Customers with > 1 Reservation (GROUP BY + HAVING)',
        sql: `SELECT c.customer_id, c.name, c.phone, c.email, COUNT(r.res_id) AS reservation_count
              FROM Customer c INNER JOIN Reservation r ON c.customer_id = r.customer_id
              GROUP BY c.customer_id, c.name, c.phone, c.email
              HAVING COUNT(r.res_id) > 1
              ORDER BY reservation_count DESC, c.name ASC;`
      },
      {
        file: 'query_05.txt',
        title: 'Query 5: Reservation Details (Customer + Room + RoomType JOIN)',
        sql: `SELECT r.res_id, c.customer_id, c.name AS customer_name, c.phone,
                     rm.room_no, rm.floor, rt.type_name, rt.price_per_night,
                     r.check_in, r.check_out, r.status
              FROM Reservation r
              INNER JOIN Customer c ON r.customer_id = c.customer_id
              INNER JOIN Room rm ON r.room_no = rm.room_no
              INNER JOIN RoomType rt ON rm.type_id = rt.type_id
              ORDER BY r.check_in DESC, r.res_id DESC;`
      },
      {
        file: 'query_06.txt',
        title: 'Query 6: Rooms Never Booked (LEFT JOIN + IS NULL)',
        sql: `SELECT rm.room_no, rt.type_name, rm.floor, rt.price_per_night, rm.status
              FROM Room rm
              INNER JOIN RoomType rt ON rm.type_id = rt.type_id
              LEFT JOIN Reservation r ON rm.room_no = r.room_no
              WHERE r.res_id IS NULL
              ORDER BY rm.room_no ASC;`
      },
      {
        file: 'query_07.txt',
        title: 'Query 7: Customer with Highest Bill (Subquery)',
        sql: `SELECT c.customer_id, c.name, c.email, r.res_id, r.room_no,
                     (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS bill_amount
              FROM Reservation r
              INNER JOIN Customer c ON r.customer_id = c.customer_id
              INNER JOIN Room rm ON r.room_no = rm.room_no
              INNER JOIN RoomType rt ON rm.type_id = rt.type_id
              WHERE r.status <> 'Cancelled'
                AND (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) = (
                  SELECT MAX(DATEDIFF(r2.check_out, r2.check_in) * rt2.price_per_night)
                  FROM Reservation r2
                  INNER JOIN Room rm2 ON r2.room_no = rm2.room_no
                  INNER JOIN RoomType rt2 ON rm2.type_id = rt2.type_id
                  WHERE r2.status <> 'Cancelled'
                );`
      },
      {
        file: 'query_08.txt',
        title: 'Query 8: Reservations for Current Month',
        sql: `SELECT r.res_id, c.name AS customer_name, r.room_no, rt.type_name,
                     r.check_in, r.check_out, r.status
              FROM Reservation r
              INNER JOIN Customer c ON r.customer_id = c.customer_id
              INNER JOIN Room rm ON r.room_no = rm.room_no
              INNER JOIN RoomType rt ON rm.type_id = rt.type_id
              WHERE YEAR(r.check_in) = YEAR(CURDATE())
                AND MONTH(r.check_in) = MONTH(CURDATE())
              ORDER BY r.check_in ASC;`
      },
      {
        file: 'query_09.txt',
        title: 'Query 9: Rooms Priced Above Average (Subquery)',
        sql: `SELECT rm.room_no, rt.type_name, rm.floor, rt.price_per_night, rm.status
              FROM Room rm INNER JOIN RoomType rt ON rm.type_id = rt.type_id
              WHERE rt.price_per_night > (SELECT AVG(price_per_night) FROM RoomType)
              ORDER BY rt.price_per_night DESC, rm.room_no ASC;`
      },
      {
        file: 'query_10.txt',
        title: 'Query 10: View vw_customer_bill',
        sql: `SELECT * FROM vw_customer_bill ORDER BY res_id ASC;`
      },
      {
        file: 'bonus_query.txt',
        title: 'Bonus Query: Free Rooms Between CURDATE()+2 and CURDATE()+5',
        sql: `SELECT rm.room_no, rt.type_name, rm.floor, rt.price_per_night, rm.status
              FROM Room rm INNER JOIN RoomType rt ON rm.type_id = rt.type_id
              WHERE rm.status <> 'Maintenance'
                AND rm.room_no NOT IN (
                  SELECT r.room_no FROM Reservation r
                  WHERE r.status <> 'Cancelled'
                    AND r.check_in < DATE_ADD(CURDATE(), INTERVAL 5 DAY)
                    AND r.check_out > DATE_ADD(CURDATE(), INTERVAL 2 DAY)
                )
              ORDER BY rm.room_no ASC;`
      }
    ];

    let summaryMd = '# MySQL 8.x Query Execution Results\n\n';
    for (const q of namedQueries) {
      const [rows] = await conn.query(q.sql);
      const formatted = formatTable(rows);
      fs.writeFileSync(path.join(RESULTS_DIR, q.file), `${q.title}\n${'='.repeat(q.title.length)}\n\n${formatted}`);
      summaryMd += `## ${q.title}\n\n\`\`\`text\n${formatted}\`\`\`\n\n`;
      console.log(`Executed ${q.file}: ${rows.length} row(s)`);
    }
    fs.writeFileSync(path.join(RESULTS_DIR, 'all_results.md'), summaryMd);
    console.log('Saved all query outputs to database/query_results/.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Database script error:', err.message);
  process.exit(1);
});
