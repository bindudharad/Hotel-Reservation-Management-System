# Testing Documentation — Hotel Reservation Management System

**Navigation:** [Documentation Index](README.md) | [QA Executive Summary](QA_Report/Executive_Summary.md)

## 1. Testing Strategy
- **Unit Testing (`tests/validators.test.js`):** Tests date format validation, `check_out > check_in`, night count calculation, exclusive check-out overlap logic, email/phone regexes, and integer bounds.
- **API & Integration Testing (`tests/api.test.js`):** Spins up the Express app on an ephemeral port (`127.0.0.1:0`) with a mocked `mysql2` pool to test all endpoints, `400`/`404`/`409`/`201`/`200` status codes, and empty dataset handling.
- **Security, Concurrency & Performance Audit (`tests/qa_audit.test.js`):** Tests SQLi parameterization, malformed JSON (`400`), DB outage (`503` without credential leak), oversized input (`400`), simultaneous overlapping bookings (`1x 201, 1x 409`), adjacent dates (`201`), and 50-request latency benchmarking.
- **Live HTTP Smoke Test:** Verifies `GET /api/health` (`200`), `GET /` (`200`), `GET /css/styles.css` (`200`), `GET /assets/hotel-hero.svg` (`200`), and `GET /api/dashboard` (`503` when DB password is unset).

## 2. Test Execution Commands
```powershell
# Run standard unit + API tests
npm test

# Run full QA audit suite (unit + API + security + concurrency + perf)
node --test tests/validators.test.js tests/api.test.js tests/qa_audit.test.js
```

## 3. Actual Test Results
- **Automated Suite:** **20/20 passed, 0 failed, 0 skipped** (`validators.test.js`: 5, `api.test.js`: 9, `qa_audit.test.js`: 6).
- **Performance (`QA-PERF-01`, AMD Ryzen 7 7435HS, 16GB RAM, 50 req):** Avg `1.48 ms`, Median `1.33 ms`, P95 `2.48 ms`, Throughput `673.5 req/s`, `0` errors.
- **Known Limitation:** Live MySQL 8.0 script execution (`schema.sql`, `seed.sql`, `queries.sql`, `bonus_query.sql`) is **BLOCKED** until `MYSQL_PASSWORD` in `backend/.env` is set by the local user.
