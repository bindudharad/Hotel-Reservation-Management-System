# Developer Guide — Hotel Reservation Management System

**Navigation:** [Documentation Index](README.md) | [System Architecture](SYSTEM_ARCHITECTURE.md) | [API Docs](API_Documentation.md)

## 1. Environment & Setup
- **Node.js:** `v24.22.3` | **npm:** `11.19.1` | **MySQL:** `8.0` (`MySQL80`)
- Install backend dependencies: `cd backend && npm install`
- Configure `backend/.env` from `backend/.env.example`.

## 2. Database & Scripts
- Initialize schema & seed data: `npm run db:setup` (runs `database/schema.sql` and `database/seed.sql`).
- Export SQL query outputs: `npm run db:queries` (writes to `database/query_results/`).

## 3. Running & Debugging
- Development mode (auto-reload): `npm run dev`
- Production/standard mode: `npm start`
- Run all tests: `node --test tests/validators.test.js tests/api.test.js tests/qa_audit.test.js`
- Check JS syntax: `node --check frontend/js/app.js`

## 4. Coding Conventions
- Use parameterized `?` SQL queries in `backend/src/controllers/*`.
- Wrap multi-step booking writes in `conn.beginTransaction()` / `commit()` / `rollback()` with `SELECT ... FOR UPDATE`.
- Escape all dynamic HTML strings in `frontend/js/app.js` with `escapeHtml()`.
- Keep secrets in `backend/.env` (never commit `.env`).
