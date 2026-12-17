# REST API Documentation — Hotel Reservation Management System

**Base URL:** `http://localhost:3000/api`  
**Authentication:** Signed HTTP-only cookie (`gs_token`, `SameSite=Lax`, `Secure` in HTTPS/prod) + double-submit CSRF header (`X-CSRF-Token` matching `gs_csrf` cookie) on all authenticated `POST`/`PUT`/`PATCH`/`DELETE` requests.  
**Response Envelope:**
- Success: `{ "success": true, "data": ..., "message"?: "..." }`
- Error: `{ "success": false, "message": "..." }` (`401` unauthenticated, `403` wrong role / invalid CSRF / cross-customer access, `429` login rate limit exceeded)

---

## 1. Public Endpoints (No Auth Required)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns API service health status (`200 OK`). |
| `GET` | `/api/public/overview` | Returns live MySQL `RoomType` pricing, category count, floor count, and min/max rates for the public homepage (zero private revenue, customer, or occupancy data). |
| `GET` | `/api/room-types` | Lists all `RoomType` records ordered by `price_per_night`. |
| `GET` | `/api/rooms` | Lists rooms or executes Bonus date-overlap availability when `check_in` & `check_out` are provided. |

---

## 2. Authentication & Session Management
| Method | Endpoint | Body / Headers | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/demo-autofill` | — | Returns local demo credentials ONLY when `NODE_ENV !== 'production'`, host is localhost, `DEMO_LOGIN_AUTOFILL=true`, and env passwords exist. |
| `POST` | `/api/auth/login` | `{ email, password, role? }` | Verifies against MySQL `app_users` (`bcryptjs`), enforces `role` (`403` on mismatch), sets `gs_token` + `gs_csrf` cookies, rate-limited (`429`). |
| `POST` | `/api/auth/register` | `{ name, phone, email, password }` | Transactionally creates `Customer` + `app_users` (forced `CUSTOMER` role), rejects duplicates (`409`), sets session cookies, rate-limited (`429`). |
| `POST` | `/api/auth/logout` | `X-CSRF-Token` (when signed in) | Revokes server session immediately and clears `gs_token` & `gs_csrf` cookies. |
| `GET` | `/api/auth/me` | `gs_token` cookie | Returns `{ user, csrfToken }` (`401` if missing, expired, or revoked). |

---

## 3. Customer Portal Endpoints (`CUSTOMER` Role Only, Strictly Self-Scoped)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/customer/dashboard` | Returns personal reservation counts, active/completed stays, total spend, and recent stays. |
| `GET` | `/api/customer/reservations` | Lists only the signed-in customer's reservations. |
| `POST` | `/api/customer/reservations` | Books a room for the signed-in customer (`403` if attempting to pass another `customer_id`). Requires `X-CSRF-Token`. |
| `PATCH` | `/api/customer/reservations/:id/cancel` | Cancels the customer's own `Confirmed` reservation (`403` if owned by another customer). Requires `X-CSRF-Token`. |
| `GET` | `/api/customer/invoices` | Lists invoices from `vw_customer_bill` for the signed-in customer. |
| `GET` | `/api/customer/invoices/:id` | Fetches a single invoice (`403` if owned by another customer). |
| `GET` / `PUT` | `/api/customer/profile` | Retrieves or updates the signed-in customer's `name` and `phone`. `PUT` requires `X-CSRF-Token`. |
| `GET` / `POST` | `/api/customer/service-requests` | Lists or submits MongoDB service requests strictly scoped to the signed-in customer's reservations. `POST` requires `X-CSRF-Token`. |

---

## 4. Shared Reservation Endpoints (`OWNER` or `CUSTOMER`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/reservations` | Transactionally locks `Room FOR UPDATE`, rejects `Maintenance` & overlapping dates (`409`). Customers are forced to their own `customer_id`. |
| `PATCH` | `/api/reservations/:id/cancel` | Transitions `Confirmed -> Cancelled` (customers restricted to own bookings). |
| `GET` | `/api/reservations/:id/bill` | Fetches itemized bill from `vw_customer_bill` (customers restricted to own bookings). |

---

## 5. Owner Portal Endpoints (`OWNER` Role Only; `403` for `CUSTOMER`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health/databases` | Independent MySQL (`hotel_reservation_db`) & MongoDB (`hotel_nosql_db`) health status. |
| `GET` | `/api/dashboard` | Room KPIs, customer/reservation counts, realized vs. confirmed revenue, recent stays, occupancy & revenue charts. |
| `GET` | `/api/billing` | Full `vw_customer_bill` ledger. |
| `GET` | `/api/reports` | Live analytical datasets for Queries 3, 4, 6, 7, 8, and 9. |
| `POST` / `PUT` / `PATCH` | `/api/rooms`, `/api/rooms/:roomNo`, `/api/rooms/:roomNo/status`, `/api/room-types/:typeId` | Manage rooms & rates; blocks manual `Occupied` without active `CheckedIn` (`409`) and blocks `Maintenance`/`Available` during `CheckedIn` (`409`). |
| `GET` / `POST` / `PUT` | `/api/customers`, `/api/customers/:id` | Search, inspect history, register, and edit guests. |
| `GET` / `PATCH` | `/api/reservations`, `/api/reservations/:id/check-in`, `/api/reservations/:id/check-out` | List all reservations; atomically transition `Confirmed -> CheckedIn` (`Room -> Occupied`) and `CheckedIn -> CheckedOut` (`Room -> Available`). |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/service-requests`, `/api/service-requests/:requestId` | Full MongoDB `service_requests` ticket management for staff/owner. |
| `GET` / `POST` | `/api/db-operations/catalog`, `/api/db-operations/execute` | Lists & executes predefined, parameterized MySQL (10 categories) and MongoDB (8 categories) DBMS demonstrations. |
