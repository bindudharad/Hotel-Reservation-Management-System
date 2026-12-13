# API Test Report — Hotel Reservation Management System

## 1. Endpoints Tested
All 16 endpoints in `backend/src/routes/api.js` were tested via `tests/api.test.js` and `tests/qa_audit.test.js` (using mocked `mysql2` pool) plus live HTTP smoke testing on `http://localhost:3000`.

| Endpoint | Verified Status Codes | Result |
| :--- | :--- | :--- |
| `GET /api/health` | `200` (Live & Mock) | **PASS** |
| `GET /api/dashboard` | `200` (Mock), `503` (Live DB error) | **PASS** |
| `GET /api/room-types`, `GET /api/rooms`, `POST /api/rooms`, `PATCH /api/rooms/:roomNo/status` | `200`, `201`, `400`, `404`, `409` | **PASS** |
| `GET /api/customers`, `GET /api/customers/:id`, `POST /api/customers`, `PUT /api/customers/:id` | `200`, `201`, `400`, `404`, `409` | **PASS** |
| `GET /api/reservations`, `POST /api/reservations`, `PATCH /api/reservations/:id/cancel`, `GET /api/reservations/:id/bill` | `200`, `201`, `400`, `404`, `409` | **PASS** |
| `GET /api/billing`, `GET /api/reports` | `200` | **PASS** |
| Unknown `/api/*` | `404` | **PASS** |
