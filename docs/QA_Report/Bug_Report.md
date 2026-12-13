# Bug Report — Hotel Reservation Management System

| Bug ID | Title | Module | Severity | Status |
| :--- | :--- | :--- | :--- | :--- |
| **BUG-01** | Oversized customer name/email (>100 chars) accepted by API | Backend (`customerController.js`) | **MEDIUM** | **RESOLVED** |
| **BUG-02** | Wildcard CORS (`*`) & missing HTTP security headers | Backend (`app.js`) | **LOW** | **RESOLVED** |
| **BUG-03** | Missing `aria-label` on room status select & `aria-current` on nav | Frontend (`app.js`) | **LOW** | **RESOLVED** |
| **BUG-04** | Billing ledger showed cancelled bill without Void indicator | Frontend (`app.js`) | **LOW** | **RESOLVED** |
| **BUG-05** | `backend/.env` has placeholder `MYSQL_PASSWORD` (`ERROR 1045`) | Environment (`backend/.env`) | **CRITICAL** | **UNRESOLVED (BLOCKED)** |

---

## Detailed Bug Records

### BUG-01: Oversized Customer Name / Email (>100 chars) Accepted by API
- **Severity:** MEDIUM | **Status:** RESOLVED
- **Steps to Reproduce:** `POST /api/customers` with 150-character `name`.
- **Expected:** `400 Bad Request`.
- **Actual (Before Fix):** Returned `201` in mocked test (would throw MySQL `ER_DATA_TOO_LONG` `500` in live DB).
- **Root Cause:** `customerController.js` checked `name.length < 2` without upper bound `> 100`.
- **Fix Applied:** Added `name.length > 100` and `email.length > 100` checks in `createCustomer` and `updateCustomer`.
- **Retest Result:** `QA-SEC-04` **PASSED** (`400 Bad Request`).

### BUG-02: Wildcard CORS & Missing Security Headers
- **Severity:** LOW | **Status:** RESOLVED
- **Fix Applied:** Restricted CORS to `CORS_ORIGIN` or `localhost`/`127.0.0.1` regex; added `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`, and `100kb` JSON body limit in `backend/src/app.js`.

### BUG-03: Accessibility Labels Missing on Dynamic Controls
- **Severity:** LOW | **Status:** RESOLVED
- **Fix Applied:** Added `aria-label="Status for room ${r.room_no}"` to room status `<select>` and `aria-current="page"` to active sidebar nav buttons in `frontend/js/app.js`.

### BUG-04: Cancelled Reservation Bill Display Ambiguity
- **Severity:** LOW | **Status:** RESOLVED
- **Fix Applied:** Updated `loadBilling()` in `frontend/js/app.js` to render cancelled reservation bills with strikethrough styling and `(Void)` label.

### BUG-05: Placeholder MySQL Password in `backend/.env`
- **Severity:** CRITICAL (External Config Blocker) | **Status:** UNRESOLVED
- **Evidence:** `GET http://localhost:3000/api/dashboard` returns `503`; direct TLS test returns `ER_ACCESS_DENIED_ERROR: Access denied for user 'root'@'localhost'`.
- **Recommended Fix:** User must replace `your_mysql_password_here` in `backend/.env` with their local MySQL `root` password and run `npm run db:setup && npm run db:queries`.
