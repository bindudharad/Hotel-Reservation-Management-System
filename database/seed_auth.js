/**
 * Safe, Idempotent Demo Authentication Account Seeder
 *
 * Applies the additive `app_users` migration without dropping or modifying
 * existing hotel tables (RoomType, Room, Customer, Reservation, vw_customer_bill)
 * and seeds local academic demonstration accounts ONLY if absent:
 *   - OWNER:    DEMO_OWNER_EMAIL (default: owner@grandstay.demo)
 *   - CUSTOMER: DEMO_GUEST_EMAIL (default: guest@grandstay.demo)
 *
 * Passwords are sourced from backend/.env (DEMO_OWNER_PASSWORD, DEMO_GUEST_PASSWORD)
 * so no plaintext demo passwords are hardcoded in application source.
 * Never resets existing passwords on repeat executions and never prints passwords.
 *
 * Usage:
 *   npm run db:seed-auth
 */
const fs = require('fs');
const path = require('path');

const backendModules = path.resolve(__dirname, '../backend/node_modules');
const mysql = require(path.join(backendModules, 'mysql2/promise'));
const bcrypt = require(path.join(backendModules, 'bcryptjs'));
require(path.join(backendModules, 'dotenv')).config({
  path: path.resolve(__dirname, '../backend/.env')
});

const BCRYPT_ROUNDS = 10;

async function seedAuthAccounts(options = {}) {
  const host = options.host || process.env.MYSQL_HOST || 'localhost';
  const port = Number(options.port || process.env.MYSQL_PORT || 3306);
  const user = options.user || process.env.MYSQL_USER || 'root';
  const password = options.password !== undefined ? options.password : (process.env.MYSQL_PASSWORD || '');
  const dbName = options.database || process.env.MYSQL_DATABASE || 'hotel_reservation_db';
  const isLocalHost = host === 'localhost' || host === '127.0.0.1';

  const ownerEmail = String(options.ownerEmail || process.env.DEMO_OWNER_EMAIL || 'owner@grandstay.demo')
    .trim()
    .toLowerCase();
  const ownerPassword = options.ownerPassword || process.env.DEMO_OWNER_PASSWORD;

  const guestEmail = String(options.guestEmail || process.env.DEMO_GUEST_EMAIL || 'guest@grandstay.demo')
    .trim()
    .toLowerCase();
  const guestPassword =
    options.guestPassword || process.env.DEMO_GUEST_PASSWORD || process.env.DEMO_CUSTOMER_PASSWORD;

  if (!ownerPassword || !guestPassword) {
    throw new Error(
      'DEMO_OWNER_PASSWORD and DEMO_GUEST_PASSWORD must be set in backend/.env before running db:seed-auth.'
    );
  }

  const conn = await mysql.createConnection({
    host,
    port,
    user,
    password,
    database: dbName,
    ssl: process.env.MYSQL_SSL_CA
      ? { ca: fs.readFileSync(path.resolve(process.env.MYSQL_SSL_CA), 'utf8'), rejectUnauthorized: true }
      : { rejectUnauthorized: !isLocalHost },
    multipleStatements: true
  });

  try {
    // 1. Apply additive auth_migration.sql cleanly against target database
    const migrationSql = fs
      .readFileSync(path.join(__dirname, 'auth_migration.sql'), 'utf8')
      .replace(/hotel_reservation_db/g, dbName);
    await conn.query(migrationSql);

    // 2. Seed OWNER account if missing (customer_id = NULL)
    const [existingOwner] = await conn.query(
      'SELECT user_id FROM app_users WHERE LOWER(email) = ? LIMIT 1',
      [ownerEmail]
    );
    let ownerCreated = false;
    if (existingOwner.length === 0) {
      const hash = await bcrypt.hash(ownerPassword, BCRYPT_ROUNDS);
      await conn.query(
        "INSERT INTO app_users (email, password_hash, role, customer_id) VALUES (?, ?, 'OWNER', NULL)",
        [ownerEmail, hash]
      );
      ownerCreated = true;
      console.log(`Created demo OWNER account: ${ownerEmail}`);
    } else {
      console.log(`Demo OWNER account already exists: ${ownerEmail} (preserved)`);
    }

    // 3. Locate or create dedicated demo Customer record for guest account
    let customerId = null;
    const [existingCustomer] = await conn.query(
      'SELECT customer_id FROM Customer WHERE LOWER(email) = ? LIMIT 1',
      [guestEmail]
    );
    if (existingCustomer.length > 0) {
      customerId = Number(existingCustomer[0].customer_id);
    } else {
      const candidatePhone = '9845000001';
      const [phoneDup] = await conn.query(
        'SELECT customer_id FROM Customer WHERE phone = ? LIMIT 1',
        [candidatePhone]
      );
      const safePhone = phoneDup.length > 0 ? '9845088990' : candidatePhone;
      const [insCust] = await conn.query(
        'INSERT INTO Customer (name, phone, email) VALUES (?, ?, ?)',
        ['Aarav Sharma', safePhone, guestEmail]
      );
      customerId = Number(insCust.insertId);
      console.log(`Created demo Customer profile #${customerId} for ${guestEmail}`);
    }

    // 4. Seed CUSTOMER user account linked to customer_id if missing
    const [existingGuestUser] = await conn.query(
      'SELECT user_id, customer_id FROM app_users WHERE LOWER(email) = ? LIMIT 1',
      [guestEmail]
    );
    let customerCreated = false;
    if (existingGuestUser.length === 0) {
      const hash = await bcrypt.hash(guestPassword, BCRYPT_ROUNDS);
      await conn.query(
        "INSERT INTO app_users (email, password_hash, role, customer_id) VALUES (?, ?, 'CUSTOMER', ?)",
        [guestEmail, hash, customerId]
      );
      customerCreated = true;
      console.log(`Created demo CUSTOMER account: ${guestEmail} (customer_id=${customerId})`);
    } else {
      console.log(`Demo CUSTOMER account already exists: ${guestEmail} (preserved)`);
    }

    return { ownerCreated, customerCreated, customerId };
  } finally {
    await conn.end();
  }
}

if (require.main === module) {
  seedAuthAccounts().catch((err) => {
    console.error('Auth seeding failed:', err.message);
    process.exit(1);
  });
}

module.exports = { seedAuthAccounts };
