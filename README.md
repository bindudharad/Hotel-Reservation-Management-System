# GRANDSTAY – Hotel Reservation Management System

A full-stack hybrid database hospitality management platform combining **MySQL 8.x** (relational ACID core) and **MongoDB** (NoSQL guest service requests) with a **Node.js + Express.js** REST API, persistent role-based authentication (`OWNER` and `CUSTOMER`), HTTP-only cookie + CSRF security, automated stay billing, and interactive DBMS demonstrations.

![Node.js](https://img.shields.io/badge/Node.js-24.x-339933?style=flat-square&logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/Express.js-4.x-000000?style=flat-square&logo=express&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.x-4479A1?style=flat-square&logo=mysql&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-NoSQL-47A248?style=flat-square&logo=mongodb&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-Frontend-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-Styling-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=flat-square&logo=javascript&logoColor=black)

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [Project Architecture](#project-architecture)
- [Project Folder Structure](#project-folder-structure)
- [Database Design](#database-design)
- [Application Screenshots](#application-screenshots)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [Running the Application](#running-the-application)
- [API Endpoints Overview](#api-endpoints-overview)
- [Database Operations Demonstration](#database-operations-demonstration)
- [Testing](#testing)
- [Security](#security)
- [Future Enhancements](#future-enhancements)
- [Contributors and Academic Information](#contributors-and-academic-information)
- [License](#license)

---

## Overview

**GRANDSTAY** is a full-stack Hotel Reservation Management System designed to replace manual, error-prone paper registers with a structured, dual-database web application.

### Why It Was Developed & Problems Solved
- **Eliminates Double-Booking:** Uses MySQL `InnoDB` transactions and date-overlap validation (`check_out > check_in` with exclusive checkout dates) to prevent conflicting room reservations.
- **Automates Billing:** Computes stay duration (`DATEDIFF`) and total charges dynamically via the `vw_customer_bill` SQL view.
- **Separates Structured & Unstructured Workloads:**
  - **MySQL (`hotel_reservation_db`)** manages structured, transactional hotel data (room types, rooms, customers, reservations, and user accounts).
  - **MongoDB (`hotel_nosql_db`)** manages flexible, document-oriented guest service requests (housekeeping, room service, maintenance, concierge, laundry, and IT support).
- **Enforces Role-Based Portals:** Provides distinct, access-controlled interfaces for hotel **Owners/Staff** and **Customers/Guests**.

---

## Key Features

- **Customer Registration & Login (`login.html`):** Self-registration and sign-in backed by persistent MySQL `app_users` records and `bcryptjs` password hashing.
- **Owner Login & Management (`owner.html`):** Dedicated Owner portal for hotel operations, analytics, room/customer management, and DBMS demonstrations.
- **Customer Dashboard (`customer.html`):** Isolated guest portal for browsing rooms, booking stays, viewing/cancelling personal reservations, checking itemized bills, updating profile details, and submitting service requests.
- **Room Type & Room Management:** Manage room categories (`RoomType`), nightly rates, floor numbers, and operational statuses (`Available`, `Occupied`, `Maintenance`).
- **Room Availability Checking:** Filter available rooms by date range (`check_in` to `check_out`) and room category.
- **Reservation Creation & Lifecycle Management:** Create bookings with overlap protection and transition reservations through `Confirmed` → `CheckedIn` → `CheckedOut` or `Cancelled`.
- **Billing & Customer Bill View:** Itemized billing powered by the MySQL `vw_customer_bill` view.
- **Customer Service Requests:** Create, filter, update, and track guest service tickets stored in MongoDB (`service_requests`).
- **MySQL & MongoDB Database Operations:** Interactive DBMS demonstration endpoints and scripts showcasing SQL and NoSQL operations.
- **Role-Based Access & Session Security:** Signed HTTP-only session cookies (`gs_token`), double-submit CSRF protection (`gs_csrf` + `X-CSRF-Token`), and sliding-window login rate limiting.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | HTML, CSS, JavaScript |
| **Backend** | Node.js, Express.js |
| **Relational Database** | MySQL |
| **NoSQL Database** | MongoDB |
| **MySQL Connector** | `mysql2` |
| **MongoDB Connector** | MongoDB Node.js Driver (`mongodb`) |
| **Security & Utilities** | `bcryptjs`, `cors`, `dotenv` |

---

## Project Architecture

```text
Browser / Frontend (index.html, login.html, customer.html, owner.html)
        ↓
Node.js + Express.js Backend (REST API, RBAC, CSRF, Rate Limiting)
        ↓
MySQL Database (hotel_reservation_db)  &  MongoDB Database (hotel_nosql_db)
        ↓
Backend JSON Response
        ↓
Frontend Display
```

- **MySQL** handles relational, ACID-compliant data: room types, rooms, customers, reservations, billing views, and authentication accounts.
- **MongoDB** handles document-based guest service requests independently of MySQL transactions.

```mermaid
flowchart TD
    A["Browser / Frontend\n(HTML, CSS, Vanilla JS)"] -->|HTTP + Cookies + X-CSRF-Token| B["Node.js + Express.js Backend\n(Routes, Controllers, Auth Middleware)"]
    B -->|mysql2 Parameterized Queries| C[("MySQL\nhotel_reservation_db")]
    B -->|MongoDB Node.js Driver| D[("MongoDB\nhotel_nosql_db")]
    C -->|Structured Rows & Views| B
    D -->|Service Request Documents| B
    B -->|JSON Response| A
```

---

## Project Folder Structure

```text
Hotel Reservation Management System/
├── backend/
│   ├── src/
│   │   ├── config/          # MySQL (db.js) & MongoDB (mongodb.js) connections
│   │   ├── controllers/     # Auth, customer, room, reservation, report, serviceRequest, dbOperations
│   │   ├── middleware/      # authMiddleware.js (RBAC, CSRF, rate limiting), errorHandler.js
│   │   ├── routes/          # api.js
│   │   ├── services/        # authService.js
│   │   ├── utils/           # validators.js
│   │   └── app.js           # Express app configuration
│   ├── .env.example         # Environment variable template
│   ├── package.json         # Backend dependencies & scripts
│   └── server.js            # Server entry point
├── database/
│   ├── query_results/       # Saved outputs for SQL queries
│   ├── auth_migration.sql   # Safe migration adding app_users table
│   ├── bonus_query.sql      # Bonus SQL query
│   ├── operations_demo.sql  # SQL operations demonstration script
│   ├── queries.sql          # Core SQL queries
│   ├── run_all_queries.js   # Node script to run setup/queries
│   ├── schema.sql           # 3NF MySQL schema + vw_customer_bill view
│   ├── seed.sql             # Initial hotel sample data
│   └── seed_auth.js         # Safe demo account seeding script
├── docs/
│   ├── QA_Report/           # QA audit reports and summaries
│   ├── screenshots/         # Project screenshots and ER diagram
│   └── *.md / *.docx / *.py # Architecture, API, DB, Testing, and User docs
├── frontend/
│   ├── assets/              # Images and SVG assets
│   ├── css/                 # styles.css, plumbline-theme.css
│   ├── js/                  # api.js, app.js, home.js, login.js, customer.js, owner.js
│   ├── customer.html        # Customer/Guest portal
│   ├── index.html           # Public homepage
│   ├── login.html           # Unified login & registration portal
│   ├── owner.html           # Owner/Admin portal
│   └── workspace.html       # Workspace view
├── mongodb/
│   ├── connection.js        # MongoDB connection helper
│   ├── operations_demo.js   # MongoDB CRUD & aggregation demo
│   └── sample_data.js       # Sample service request documents
├── tests/
│   ├── api.test.js
│   ├── lifecycle_and_dbops.test.js
│   ├── mongodb_integration.test.js
│   ├── mysql_integration.test.js
│   ├── qa_audit.test.js
│   ├── rbac_auth.test.js
│   └── validators.test.js
├── package.json             # Root scripts
└── README.md                # Project documentation
```

---

## Database Design

### MySQL Database: `hotel_reservation_db`

| Table / View | Purpose | Key Columns & Relationships |
| :--- | :--- | :--- |
| **`RoomType`** | Room categories and nightly rates | `type_id` (PK), `type_name` (UNIQUE), `price_per_night` (`> 0`) |
| **`Room`** | Physical hotel rooms & status | `room_no` (PK), `type_id` (FK → `RoomType.type_id`), `floor`, `status` (`Available`, `Occupied`, `Maintenance`) |
| **`Customer`** | Registered guest profiles | `customer_id` (PK), `name`, `phone` (UNIQUE), `email` (UNIQUE) |
| **`Reservation`** | Room bookings & stay lifecycle | `res_id` (PK), `customer_id` (FK → `Customer.customer_id`), `room_no` (FK → `Room.room_no`), `check_in`, `check_out`, `status` (`Confirmed`, `CheckedIn`, `CheckedOut`, `Cancelled`) |
| **`app_users`** | Persistent authentication accounts | `user_id` (PK), `email` (UNIQUE), `password_hash`, `role` (`OWNER`, `CUSTOMER`), `customer_id` (UNIQUE FK → `Customer.customer_id`, nullable for Owners) |
| **`vw_customer_bill`** | SQL View for itemized billing | Joins `Reservation`, `Customer`, `Room`, and `RoomType` to compute `total_nights` (`DATEDIFF`) and `total_bill` |

### MongoDB Database: `hotel_nosql_db`

- **Collection:** `service_requests`
- **Document Fields:**
  - `request_id`: Unique string identifier (e.g., `SR12345678`)
  - `reservation_id`: Positive integer referencing the booking
  - `room_no`: Positive integer room number
  - `category`: `Housekeeping`, `Room Service`, `Maintenance`, `Concierge`, `Laundry`, or `IT Support`
  - `description`: Service request details (3–500 characters)
  - `priority`: `Low`, `Medium`, `High`, or `Urgent`
  - `status`: `Pending`, `In Progress`, `Completed`, or `Cancelled`
  - `created_at`: Creation timestamp
  - `updated_at`: Last update timestamp

> **Note:** MySQL stores structured relational records and billing views, whereas MongoDB stores flexible guest service request documents.

---

## Application Screenshots

> The following screenshots are available in [`docs/screenshots/`](docs/screenshots/):

### Home Page
![Home Page](docs/screenshots/04_GrandStay_Homepage_Live.png)

### Customer & Owner Login Portal
![Login Portal](docs/screenshots/03_GrandStay_Login_Portal.png)

### Database Operations & MongoDB
![Database Operations](docs/screenshots/02_Database_Operations_MongoDB.png)

### Entity-Relationship (ER) Diagram
![ER Diagram](docs/screenshots/01_ER_Diagram.png)

---

## Installation and Setup

### 1. Required Software
- **Node.js** (v18+ or v24.x recommended)
- **MySQL 8.x** (configured on port `3307` in `.env.example`)
- **MongoDB** (running on `mongodb://localhost:27017`)
- **Git**

### 2. Clone Repository & Open Directory (Windows PowerShell)
```powershell
git clone https://github.com/bindudharad/Hotel-Reservation-Management-System.git
cd "Hotel-Reservation-Management-System"
```

### 3. Install Dependencies
```powershell
cd backend
npm install
cd ..
```

### 4. Configure Environment Variables
Copy `backend\.env.example` to `backend\.env` and update the placeholder values with your local credentials:
```powershell
Copy-Item backend\.env.example backend\.env
```

### 5. Configure MySQL & MongoDB
- Ensure your **MySQL 8.x** server is running on the port specified in `backend\.env` (`MYSQL_PORT=3307` by default in `.env.example`).
- Ensure your **MongoDB** service is running on `mongodb://localhost:27017`.

### 6. Run Database Migrations & Setup Safely
- **For a fresh database** (creates `hotel_reservation_db`, tables, view, and seed data):
  ```powershell
  npm run db:setup
  ```
  > **Warning:** `schema.sql` drops and recreates `RoomType`, `Room`, `Customer`, `Reservation`, and `vw_customer_bill`. Do **not** run `npm run db:setup` on an already populated database if you want to preserve existing data.
- **To add the `app_users` table safely** without dropping existing hotel tables, run `database/auth_migration.sql` in MySQL.

### 7. Seed Demo Accounts
```powershell
npm run db:seed-auth
```

### 8. Start the Application
```powershell
npm start
```

### 9. Open in Browser
Navigate to `http://localhost:3000` in your browser.

---

## Environment Variables

Configure `backend\.env` using `backend\.env.example` as a template. **Never commit `backend\.env` or real credentials to Git.**

```env
# Server Configuration
PORT=3000

# MySQL 8.x Database Configuration (Primary Relational Database)
MYSQL_HOST=localhost
MYSQL_PORT=3307
MYSQL_USER=hotel_app
MYSQL_PASSWORD=your_mysql_password_here
MYSQL_DATABASE=hotel_reservation_db

# MongoDB Database Configuration (Secondary NoSQL Database)
MONGODB_URI=mongodb://localhost:27017
MONGODB_DATABASE=hotel_nosql_db

# Session Security & Rate Limiting
AUTH_SECRET=replace_with_64_char_random_hex_secret
SESSION_TTL_MS=7200000
LOGIN_RATE_LIMIT_MAX=12

# Local Academic Demo Autofill (ONLY active when NODE_ENV!=production and DEMO_LOGIN_AUTOFILL=true)
DEMO_LOGIN_AUTOFILL=false
DEMO_OWNER_EMAIL=owner@grandstay.demo
DEMO_OWNER_PASSWORD=replace_with_demo_owner_password
DEMO_GUEST_EMAIL=guest@grandstay.demo
DEMO_GUEST_PASSWORD=replace_with_demo_guest_password
```

---

## Running the Application

| Task | Command |
| :--- | :--- |
| **Start Backend & Serve Frontend** | `npm start` |
| **Start in Watch Mode (Dev)** | `npm run dev` |
| **Run Unit, API & RBAC Tests** | `npm test` |
| **Run SQL Queries Script** | `npm run db:queries` |
| **Run MongoDB Demo Operations** | `npm run mongo:demo` |

---

## API Endpoints Overview

All API routes are mounted under `/api`:

| Access Level | Method & Endpoint | Description |
| :--- | :--- | :--- |
| **Public** | `GET /api/health` | Service health check |
| **Public** | `GET /api/public/overview`, `/api/room-types`, `/api/rooms` | Browse room types, rates, and availability |
| **Auth** | `POST /api/auth/login`, `/api/auth/register`, `/api/auth/logout`, `GET /api/auth/me` | Session authentication and registration |
| **Customer** | `GET /api/customer/dashboard`, `GET/POST /api/customer/reservations`, `PATCH /api/customer/reservations/:id/cancel` | Guest dashboard, bookings, and self-cancellation |
| **Customer** | `GET /api/customer/invoices`, `GET/PUT /api/customer/profile`, `GET/POST /api/customer/service-requests` | Guest invoices, profile, and MongoDB service requests |
| **Shared** | `POST /api/reservations`, `PATCH /api/reservations/:id/cancel`, `GET /api/reservations/:id/bill` | Role-scoped booking, cancellation, and billing |
| **Owner** | `GET /api/health/databases`, `GET /api/dashboard`, `/api/billing`, `/api/reports` | DB health, KPIs, billing ledger, and SQL analytics |
| **Owner** | `POST/PUT/PATCH /api/rooms`, `PATCH /api/room-types/:typeId` | Room and room-type management |
| **Owner** | `GET/POST/PUT /api/customers`, `GET /api/reservations`, `PATCH .../check-in`, `PATCH .../check-out` | Guest directory and reservation lifecycle |
| **Owner** | `GET/POST/PATCH/DELETE /api/service-requests` | Full MongoDB service request management |
| **Owner** | `GET /api/db-operations/catalog`, `POST /api/db-operations/execute` | Interactive MySQL & MongoDB DBMS demonstrations |

---

## Database Operations Demonstration

### MySQL (`hotel_reservation_db`)
Demonstrated via [`database/operations_demo.sql`](database/operations_demo.sql), [`database/queries.sql`](database/queries.sql), and the Owner Portal's **Database Operations** tab:
- `CREATE` (tables, constraints, indexes, views)
- `INSERT`, `SELECT`, `UPDATE`, `DELETE`
- `JOIN` (inner/left joins across `RoomType`, `Room`, `Customer`, `Reservation`)
- `GROUP BY` & Aggregate Functions (`COUNT`, `SUM`, `AVG`)
- Views (`vw_customer_bill`)
- Transactions (`BEGIN` / `COMMIT` / `ROLLBACK` with `FOR UPDATE` locking)

### MongoDB (`hotel_nosql_db.service_requests`)
Demonstrated via [`mongodb/operations_demo.js`](mongodb/operations_demo.js) and the Owner Portal's **Database Operations** tab:
- Insert (`insertOne`, `insertMany`)
- Find (`find`, `findOne` with projections)
- Update (`updateOne`)
- Delete (`deleteOne`)
- Filtering (by `status`, `priority`, `category`, `room_no`, `reservation_id`)
- Sorting (`sort({ created_at: -1 })`)
- Counting (`countDocuments`)
- Aggregation (`aggregate` pipelines)

---

## Testing

The project uses Node.js's built-in test runner (`node --test`).

- **Test Suite Files (`tests/`):**
  - `validators.test.js` — Date, email, phone, integer, and overlap validators
  - `api.test.js` — Health check, customers, rooms, reservations, reports, billing, and error handling
  - `rbac_auth.test.js` — Owner/Customer login, registration, data isolation, CSRF, logout, and rate limiting
  - `lifecycle_and_dbops.test.js`, `mysql_integration.test.js`, `mongodb_integration.test.js`, `qa_audit.test.js`

- **Verified Test Execution (`npm test`):**
  - Command: `npm test` (`node --test tests/validators.test.js tests/api.test.js tests/rbac_auth.test.js`)
  - Result: **23 passed, 0 failed, 0 skipped**

---

## Security

Implemented security controls in [`backend/src/middleware/authMiddleware.js`](backend/src/middleware/authMiddleware.js) and [`backend/src/services/authService.js`](backend/src/services/authService.js):
- **Password Hashing:** Passwords are hashed with `bcryptjs` before storage in `app_users`.
- **Session & Cookie Security:** Authentication uses signed HTTP-only cookies (`gs_token`) rather than `localStorage` tokens.
- **CSRF Protection:** Double-submit CSRF validation (`gs_csrf` cookie + `X-CSRF-Token` header) is enforced on authenticated state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Role-Based Access Control (RBAC):** `requireAuth` and `requireRole('OWNER')` / `requireRole('CUSTOMER')` protect routes and enforce customer data isolation.
- **Rate Limiting:** Sliding-window rate limiting on login/registration endpoints (`LOGIN_RATE_LIMIT_MAX`).
- **Input Validation:** Request payloads and query parameters are validated in `backend/src/utils/validators.js` and controllers.
- **Environment Variable Management:** Secrets and database credentials are loaded via `dotenv` from `backend/.env` (excluded from Git via `.gitignore`).

---

## Future Enhancements

- Online payment gateway integration (e.g., Stripe / Razorpay)
- Automated email and SMS booking confirmations
- Downloadable PDF invoice generation
- Customer ratings and review system
- Advanced revenue and occupancy forecasting analytics
- Native mobile application (Android / iOS)
- Cloud deployment (Docker + managed MySQL & MongoDB)

---

## Contributors and Academic Information

| Field | Details |
| :--- | :--- |
| **Team Members** | `<Member 1 Name>`, `<Member 2 Name>`, `<Member 3 Name>`, `<Member 4 Name>` |
| **USNs** | `<USN 1>`, `<USN 2>`, `<USN 3>`, `<USN 4>` |
| **Department** | Department of Artificial Intelligence & Data Science |
| **College** | Siddaganga Institute of Technology (SIT) |
| **Project Guide** | `<Guide Name>` |
| **Academic Year** | `<Academic Year>` |

---

## License

No license has been specified for this repository.
