# Security Documentation — Hotel Reservation Management System

**Navigation:** [Documentation Index](README.md) | [QA Security Audit](QA_Report/Security_Audit.md)

## 1. Implemented Security Controls
- **SQL Injection Protection:** All queries in `backend/src/controllers/*` use parameterized `?` placeholders via `mysql2/promise` (never string-concatenating user input into SQL).
- **XSS Prevention:** All dynamic database values rendered in `frontend/js/app.js` pass through `escapeHtml()` before DOM insertion.
- **Environment & Credential Hygiene:** Database credentials live in `backend/.env`, which is excluded from version control in `.gitignore`. Only `backend/.env.example` with placeholders is tracked.
- **MySQL TLS Transport:** `backend/src/config/db.js` and `database/run_all_queries.js` configure TLS (`ssl`) for MySQL 8.0 `caching_sha2_password` authentication without downgrading to `mysql_native_password`.
- **Input Validation & Bounds:** Server-side checks in `validators.js` and controllers enforce date ordering (`check_out > check_in`), valid email/phone formats, positive integers, and `<= 100` character limits on customer `name` and `email`.
- **HTTP Headers & CORS (`backend/src/app.js`):**
  - CORS restricted to `process.env.CORS_ORIGIN` or `localhost`/`127.0.0.1` origins.
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: no-referrer`.
  - JSON payload limit set to `100kb`.
- **Safe Error Handling (`backend/src/middleware/errorHandler.js`):** Returns `503` on database connectivity/auth failures without exposing passwords or stack traces.

## 2. Remaining Security Limitations
- **No Staff Authentication / RBAC:** Designed as a single-tier local administrative dashboard; adding JWT/session login and role-based access control is recommended before any public network deployment.
- **No Rate Limiting:** Express rate-limiting middleware is not installed.
