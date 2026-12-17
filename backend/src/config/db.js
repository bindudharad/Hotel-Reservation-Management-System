const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const host = process.env.MYSQL_HOST || 'localhost';
const isLocalHost = host === 'localhost' || host === '127.0.0.1';

function buildSslConfig() {
  if (process.env.MYSQL_SSL_CA) {
    return {
      ca: fs.readFileSync(path.resolve(process.env.MYSQL_SSL_CA), 'utf8'),
      rejectUnauthorized: true
    };
  }
  if (process.env.MYSQL_SSL === 'false') {
    return undefined;
  }
  // Encrypt local MySQL 8.0 caching_sha2_password connections using TLS
  return {
    rejectUnauthorized: !isLocalHost
  };
}

const ssl = buildSslConfig();

const poolConfig = {
  host,
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'hotel_reservation_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
  ...(ssl ? { ssl } : {}),
  // Strictly local-only fallback if TLS is explicitly disabled
  ...(!ssl && isLocalHost && process.env.MYSQL_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true'
    ? { allowPublicKeyRetrieval: true }
    : {})
};

const pool = mysql.createPool(poolConfig);

async function checkMysqlHealth() {
  const database = process.env.MYSQL_DATABASE || 'hotel_reservation_db';
  try {
    const [rows] = await pool.query('SELECT DATABASE() AS db, VERSION() AS version');
    return {
      status: 'connected',
      database: rows[0]?.db || database,
      version: rows[0]?.version || 'MySQL 8.x'
    };
  } catch (err) {
    return {
      status: 'unavailable',
      database,
      error: err.code || err.message
    };
  }
}

module.exports = { pool, checkMysqlHealth };
