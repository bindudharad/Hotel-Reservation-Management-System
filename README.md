# GrandStay — Hotel Reservation Management System

**A hybrid MySQL 8.4 (relational) + MongoDB (NoSQL) database and full-stack hospitality administration platform featuring role-based Owner & Customer Portals, persistent MySQL authentication, HTTP-only cookie + CSRF security, automated stay billing, and interactive DBMS demonstrations.**

![MySQL](https://img.shields.io/badge/Database-MySQL%208.4-4479A1?style=flat-square&logo=mysql&logoColor=white)
![MongoDB](https://img.shields.io/badge/NoSQL-MongoDB-47A248?style=flat-square&logo=mongodb&logoColor=white)
![Node.js](https://img.shields.io/badge/Runtime-Node.js%2024.x-339933?style=flat-square&logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/Backend-Express.js-000000?style=flat-square&logo=express&logoColor=white)
![Security](https://img.shields.io/badge/Auth-HttpOnly%20Cookie%20%2B%20CSRF%20%2B%20RBAC-1E3A5F?style=flat-square)

**Category:** Full-Stack Hybrid DBMS & Hospitality Management System  
**Institution:** Siddaganga Institute of Technology — Department of Artificial Intelligence & Data Science  
**Class:** B1 | **Team:** 3

---

## 1. Project Overview
**GrandStay** replaces manual paper-based hotel booking registers with an ACID-compliant **MySQL 8.4** relational database (`hotel_reservation_db`), a secondary **MongoDB** document database (`hotel_nosql_db`) for guest service requests, a parameterized **Node.js + Express.js** REST API with persistent MySQL RBAC authentication, and a multi-portal web interface:
- **Public Showcase Homepage (`index.html`):** Displays live room-category pricing hydrated directly from MySQL via `/api/public/overview` without exposing private revenue, customer, or occupancy data.
- **Unified Sign-In & Registration (`login.html`):** Supports Customer Login, Owner Login, and Guest Self-Registration backed by persistent MySQL `app_users` and `bcryptjs`.
- **Guest Portal (`customer.html`):** Strictly isolated customer dashboard, room availability search, self-booking, cancellation, itemized invoices, profile editing, and MongoDB service requests.
- **Owner Portal (`owner.html`):** Full hospitality suite covering Dashboard KPIs, Room Management, Customer Directory, Reservation Lifecycle (`Confirmed → CheckedIn → CheckedOut / Cancelled`), Billing Ledger, SQL Reports, Guest Service Requests, and interactive MySQL/MongoDB DBMS Operations.

---

## 2. Database Design & Security Highlights
- **3NF Relational Core (`hotel_reservation_db`):** `RoomType` (4 tiers), `Room` (12 rooms), `Customer`, `Reservation`, and `vw_customer_bill`.
- **Persistent User Accounts (`app_users`):** Added safely via [`database/auth_migration.sql`](database/auth_migration.sql) and [`database/seed_auth.js`](database/seed_auth.js) without dropping or altering existing hotel tables.
- **MongoDB Secondary Store (`hotel_nosql_db`):** `service_requests` collection with `$jsonSchema` validation, unique index `uq_service_request_id`, and compound filtering indexes.
- **Security Controls:**
  - HTTP-only `gs_token` session cookies (`SameSite=Lax`, `Secure` in HTTPS/production) — no `localStorage` auth tokens.
  - Double-submit CSRF validation (`gs_csrf` cookie + `X-CSRF-Token` header) on all authenticated state-changing requests.
  - Sliding-window login & registration rate limiting (`429 Too Many Requests`).
  - Strict role enforcement (`OWNER` vs. `CUSTOMER`) and per-customer data isolation across MySQL and MongoDB.

---

## 3. Technology Stack
| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Primary RDBMS** | MySQL 8.4 (`InnoDB`, port `3307`) | 3NF core schema, `app_users`, constraints, views, `FOR UPDATE` transactions |
| **Secondary NoSQL** | MongoDB (`27017`) | `hotel_nosql_db.service_requests` with schema validation & indexes |
| **Drivers & Security** | `mysql2`, `mongodb`, `bcryptjs`, `cors`, `dotenv` | Parameterized SQL, MongoDB CRUD/aggregation, bcrypt hashing, CORS |
| **Backend** | Node.js `v24.22.3` & Express.js `4.x` | REST API, RBAC, CSRF, rate limiting, whitelisted DBMS operations |
| **Frontend** | HTML5, CSS3, Vanilla JS | Public homepage, Login portal, Guest portal, Owner portal |
| **Testing** | Node.js Test Runner (`node --test`) | Unit, API, RBAC/CSRF/rate-limit, live MySQL & live MongoDB integration |

---

## 4. Application Portals & Features
1. **Public Homepage (`index.html`):** Live room category rates from `/api/public/overview`, date-overlap protection highlights, and navigation to portals.
2. **Authentication Portal (`login.html`):** Customer Login, Owner Login, and Customer Self-Registration (dev-only autofill controlled by `DEMO_LOGIN_AUTOFILL=true` in local `.env`).
3. **Guest Portal (`customer.html`):** Personal dashboard, Explore Rooms, Book a Room, My Reservations (with self-cancel), My Invoices (printable), Service Requests (MongoDB), and My Profile.
4. **Owner Portal (`owner.html`):**
   - **Dashboard:** KPIs, occupancy & revenue charts, recent reservations, occupancy/revenue tables.
   - **Room Management:** Add/edit rooms, update status (blocks manual `Occupied` without active `CheckedIn`), date-range availability check.
   - **Customer Management:** Register/edit guests, search, and inspect booking history.
   - **Reservations:** 5-step stepper, overlap-guarded booking, **Check In**, **Check Out**, and **Cancel**.
   - **Billing & SQL Reports:** `vw_customer_bill` ledger, invoices, and live analytics (Queries 3, 4, 6, 7, 8, 9).
   - **Service Requests & Database Operations:** MongoDB ticket management + interactive MySQL (10 categories) and MongoDB (8 categories) DBMS demonstrations.

---

## 5. Project Folder Structure
```text
Hotel Reservation Management System/
├── database/
│   ├── schema.sql
│   ├── seed.sql
│   ├── auth_migration.sql
│   ├── seed_auth.js
│   ├── queries.sql
│   ├── bonus_query.sql
│   ├── operations_demo.sql
│   ├── run_all_queries.js
│   └── query_results/
├── mongodb/
│   ├── connection.js
│   ├── sample_data.js
│   └── operations_demo.js
├── backend/
│   ├── src/
│   │   ├── config/ (db.js, mongodb.js)
│   │   ├── controllers/ (auth, customer, customerPortal, dbOperations, report, reservation, room, serviceRequest)
│   │   ├── middleware/ (authMiddleware.js, errorHandler.js)
│   │   ├── routes/api.js
│   │   ├── services/authService.js
│   │   ├── utils/validators.js
│   │   └── app.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── assets/
│   ├── css/ (plumbline-theme.css, styles.css)
│   ├── js/ (api.js, app.js, customer.js, home.js, login.js, owner.js)
│   ├── index.html
│   ├── login.html
│   ├── customer.html
│   ├── owner.html
│   └── workspace.html
├── docs/
│   ├── QA_Report/
│   ├── screenshots/
│   ├── Hotel_Reservation_Management_Project_Report.docx
│   └── *.md
├── tests/
│   ├── validators.test.js
│   ├── api.test.js
│   ├── lifecycle_and_dbops.test.js
│   ├── rbac_auth.test.js
│   ├── mysql_integration.test.js
│   ├── mongodb_integration.test.js
│   ├── qa_audit.test.js
│   └── Test_Cases.md
├── .gitignore
├── package.json
└── README.md
```

---

## 6. Windows 11 Setup & Running Commands
- **Prerequisites:** Node.js `v20+` (verified `v24.22.3`), MySQL `8.4.13` running on port `3307`, MongoDB Server running on port `27017`.
- **Security Note:** Never run `npm run db:setup` on an already populated database (`schema.sql` drops and recreates tables). Use `npm run db:seed-auth` for non-destructive authentication migration on an existing database. Use a dedicated restricted MySQL application user (e.g., `hotel_app`) rather than `root` in production, and rotate any previously shared local passwords.

```powershell
# 1. Navigate to the project root
cd "c:\Projects\Hotel Reservation Management System"

# 2. Install backend dependencies
cd backend
npm install
cd ..

# 3. Create backend/.env from template and configure local credentials
Copy-Item backend\.env.example backend\.env
notepad backend\.env

# 4a. For a BRAND-NEW empty database only (creates schema + seed data):
npm run db:setup

# 4b. Apply additive app_users migration and seed demo login accounts (safe on existing DB):
npm run db:seed-auth

# 5. Execute all 10 MySQL queries + bonus query and refresh database/query_results/:
npm run db:queries

# 6. Execute all 14 MongoDB operations against hotel_nosql_db.service_requests:
npm run mongo:demo

# 7. Start the application server (http://localhost:3000)
npm start
```

---

## 7. Environment Variables (`backend/.env.example`)
Configured locally in `backend/.env` (excluded from Git and submission archives):

| Variable | Example / Placeholder | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | Express HTTP server port |
| `MYSQL_HOST` | `localhost` | MySQL server hostname |
| `MYSQL_PORT` | `3307` | MySQL server port |
| `MYSQL_USER` | `hotel_app` | Restricted MySQL application user |
| `MYSQL_PASSWORD` | `your_mysql_password_here` | MySQL password |
| `MYSQL_DATABASE` | `hotel_reservation_db` | Primary relational database name |
| `MONGODB_URI` | `mongodb://localhost:27017` | MongoDB connection URI |
| `MONGODB_DATABASE` | `hotel_nosql_db` | Secondary NoSQL database name |
| `AUTH_SECRET` | `replace_with_64_char_random_hex_secret` | HMAC secret for signing session tokens |
| `DEMO_LOGIN_AUTOFILL` | `false` | Set `true` only in local academic dev mode |
| `DEMO_OWNER_EMAIL` | `owner@grandstay.demo` | Demo Owner email |
| `DEMO_OWNER_PASSWORD` | `replace_with_demo_owner_password` | Demo Owner password (sourced from `.env`) |
| `DEMO_GUEST_EMAIL` | `guest@grandstay.demo` | Demo Guest email |
| `DEMO_GUEST_PASSWORD` | `replace_with_demo_guest_password` | Demo Guest password (sourced from `.env`) |

---

## 8. Verified Test Results
```powershell
npm test
cd backend; npm test
```
- **Root Suite (`npm test`):** **23 passed, 0 failed, 0 skipped** (`validators.test.js`: 5, `api.test.js`: 9, `rbac_auth.test.js`: 9).
- **Full Backend Suite (`cd backend && npm test`):** **41 passed, 0 failed, 0 skipped**, including live MySQL `8.4.13` (port `3307`) integration (`MYSQL-INT-01`, `MYSQL-INT-02`), live MongoDB integration (`MONGO-INT-01`, `MONGO-API-01`), lifecycle & consistency tests, RBAC/CSRF/rate-limit tests, and security/concurrency/performance audits.

---

## 9. Screenshots & Documentation Index
- **Verified Screenshots:**
  - ER Diagram: [docs/screenshots/01_ER_Diagram.png](docs/screenshots/01_ER_Diagram.png)
  - Database Operations (MongoDB): [docs/screenshots/02_Database_Operations_MongoDB.png](docs/screenshots/02_Database_Operations_MongoDB.png)
  - Login Portal: [docs/screenshots/03_GrandStay_Login_Portal.png](docs/screenshots/03_GrandStay_Login_Portal.png)
  - Live Homepage: [docs/screenshots/04_GrandStay_Homepage_Live.png](docs/screenshots/04_GrandStay_Homepage_Live.png)
- **Full Docs:** [Database Design](docs/Database_Design.md) | [API Documentation](docs/API_Documentation.md) | [SQL & MongoDB Queries](docs/SQL_Queries_Documentation.md) | [System Architecture](docs/SYSTEM_ARCHITECTURE.md) | [Testing Documentation](docs/TESTING_DOCUMENTATION.md) | [User Guide](docs/USER_GUIDE.md) | [Academic Report (DOCX)](docs/Hotel_Reservation_Management_Project_Report.docx)

---

## 10. Project Team & Academic Context
- **Institution:** Siddaganga Institute of Technology, Tumakuru — Dept. of AI & DS (Class B1, Team 3)
- **Members:** Bindudhara D (`1SI24AD011`), Chethan Kumar (`1SI24AD013`), Chirag P (`1SI24AD014`), Darshini (`1SI24AD015`)
