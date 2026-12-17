# Testing Documentation — Hotel Reservation Management System

**Navigation:** [Documentation Index](README.md) | [QA Executive Summary](QA_Report/Executive_Summary.md)

## 1. Testing Strategy
- **Unit Testing (`tests/validators.test.js`):** Tests date format validation, `check_out > check_in`, night count calculation, exclusive check-out overlap logic, email/phone regexes, and integer bounds.
- **Core API Testing (`tests/api.test.js`):** Spins up Express on `127.0.0.1:0` and tests core hotel endpoints using signed HTTP-only cookie + CSRF headers.
- **RBAC, Cookie, CSRF & Rate-Limit Testing (`tests/rbac_auth.test.js`):** Tests MySQL `app_users` + `bcryptjs` login, HTTP-only `gs_token` + `gs_csrf` cookies, role mismatch (`403`), registration (`CUSTOMER`-only, duplicate `409`), unauthenticated access (`401`), customer rejection on Owner endpoints (`403`), cross-customer data isolation (`403`), CSRF rejection (`403`), logout revocation (`401`), session expiration (`401`), login rate limiting (`429`), and `DEMO_LOGIN_AUTOFILL` gating.
- **Lifecycle, Consistency & Public Catalog (`tests/lifecycle_and_dbops.test.js`):** Tests `Confirmed -> CheckedIn -> CheckedOut`, invalid transitions (`409`), prevention of manual `Occupied` status without an active `CheckedIn` reservation (`409`), `/api/public/overview` data privacy, `/api/health/databases`, and `/api/db-operations/*` whitelisting.
- **Live MySQL `8.4.13` (Port `3307`) Integration (`tests/mysql_integration.test.js`):** Executes `schema.sql`, `seed.sql`, `auth_migration.sql`, `seed_auth.js` idempotency, persistent registration + login across simulated server restart, live room check-in/out lifecycle consistency, CHECK constraints, Query 6, and real 2-connection `FOR UPDATE` concurrency in isolated `hotel_reservation_test_db`.
- **Live MongoDB Integration (`tests/mongodb_integration.test.js`):** Executes all 14 MongoDB operations in isolated `hotel_nosql_test_db` plus live `/api/service-requests` CRUD and all 8 MongoDB DBMS UI operations.
- **Security, Concurrency & Performance Audit (`tests/qa_audit.test.js`):** Tests SQLi parameterization, malformed JSON (`400`), DB outage (`503`), oversized input (`400`), concurrent overlapping bookings (`1x 201, 1x 409`), adjacent dates (`201`), and 50-request latency benchmarking.
- **Live Browser Verification (`http://localhost:3000`):** Verified Homepage (`/api/public/overview` 200 OK, zero `/api/dashboard` calls, live MySQL prices `₹7,500/nt` / `₹4,000` / `₹6,500`, zero horizontal overflow on desktop/tablet/mobile), Owner Portal (`mysql_view` & `mongo_db_collection`, KPIs, health pills), Customer Portal (`Aarav Sharma`, Explore Rooms, Book a Room, Owner route guard), and zero console errors.

## 2. Test Execution Commands
```powershell
# Run root tests (validators + core API + RBAC/CSRF/rate-limit)
npm test

# Run complete backend test suite (all 7 test files incl. live MySQL 3307 & live MongoDB)
cd backend
npm test

# Run live MySQL 10+1 queries and standalone MongoDB 14-operation demo
npm run db:queries
npm run mongo:demo
```

## 3. Actual Verified Test Results
- **Root Suite (`npm test`):** **23 passed, 0 failed, 0 skipped** (`validators.test.js`: 5, `api.test.js`: 9, `rbac_auth.test.js`: 9).
- **Full Backend Suite (`cd backend && npm test`):** **41 passed, 0 failed, 0 skipped**:
  - `validators.test.js`: **5/5 passed**
  - `api.test.js`: **9/9 passed**
  - `rbac_auth.test.js`: **9/9 passed**
  - `lifecycle_and_dbops.test.js`: **8/8 passed**
  - `mongodb_integration.test.js`: **2/2 passed LIVE** (`localhost:27017`)
  - `mysql_integration.test.js`: **2/2 passed LIVE** (`localhost:3307`, MySQL `8.4.13`)
  - `qa_audit.test.js`: **6/6 passed** (Perf: 50 req, 0 errors, Avg `2.41 ms`, Median `2.11 ms`, P95 `5.14 ms`, Throughput `413.5 req/s`)
- **Live MySQL Query Suite (`npm run db:queries`):** **11/11 queries executed cleanly** (10 compulsory + Bonus availability query) against `hotel_reservation_db` on port `3307`.
- **Live Isolated DDL/DML/Transaction Demo (`database/operations_demo.sql`):** Executed cleanly against `hotel_dbms_demo` (`43` statement result sets).
- **Live MongoDB Demo (`npm run mongo:demo`):** **14/14 operations passed LIVE** against `hotel_nosql_db.service_requests`.
