# Performance Report — Hotel Reservation Management System

## 1. Test Environment Specifications
- **CPU:** AMD Ryzen 7 7435HS
- **Memory:** 16 GB RAM
- **Runtime:** Node.js `v24.22.3` on Windows
- **Target:** Express.js HTTP server (`127.0.0.1`, ephemeral port, mocked `mysql2` pool)

## 2. Measured Results (`QA-PERF-01`, 50 Sequential Requests)
- **Before Fix:** Avg `1.41 ms` | Median `1.23 ms` | P95 `2.63 ms` | Throughput `703.3 req/s` | Errors `0`
- **After Fix (with security headers middleware):** Avg `2.23 ms` | Median `2.00 ms` | P95 `4.06 ms` | Throughput `446.1 req/s` | Errors `0`

## 3. Database Indexing Review
- `idx_room_type_status` on `Room(type_id, status)`
- `idx_res_room_dates` on `Reservation(room_no, status, check_in, check_out)`
- `idx_res_customer` on `Reservation(customer_id)`
- `idx_res_checkin` on `Reservation(check_in)`

*Note: Live MySQL query latency under load is **NOT TESTED / BLOCKED** until `BUG-05` (`backend/.env` password) is resolved.*
