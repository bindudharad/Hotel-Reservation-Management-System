# Frequently Asked Questions (FAQ)

**Navigation:** [Documentation Index](README.md) | [User Guide](USER_GUIDE.md)

### 1. Why does the dashboard show `—` and a yellow `Database connection unavailable` banner?
`backend/.env` is either missing or still has `MYSQL_PASSWORD=your_mysql_password_here` (`ERROR 1045`), or the `MySQL80` Windows service is stopped. Set your real MySQL `root` password in `backend/.env` and restart `npm start`.

### 2. Why did I see `caching_sha2_password` RSA public key errors earlier?
`mysql2` 3.26.x requires TLS (`ssl`) or explicit public key retrieval for MySQL 8.0's `caching_sha2_password`. This is already fixed in `backend/src/config/db.js` and `database/run_all_queries.js` using TLS.

### 3. Can a new guest check in on the exact day another guest checks out?
Yes. Check-out dates are treated as **exclusive** (`existing_check_in < requested_check_out AND existing_check_out > requested_check_in`).

### 4. Why can't I book a room marked `Maintenance`?
Business rules and `reservationController.js` block reservations on `Maintenance` rooms with `409 Conflict`. Change the room status back to `Available` in Room Management first.

### 5. Do cancelled reservations block future bookings?
No. Both `bonus_query.sql` and `reservationController.js` filter `status <> 'Cancelled'`.
