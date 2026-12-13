# Hotel Reservation Management System

**A normalized MySQL 8.0 relational database and full-stack hospitality administration dashboard built to eliminate double bookings and automate stay billing.**

![MySQL](https://img.shields.io/badge/Database-MySQL%208.0-4479A1?style=flat-square&logo=mysql&logoColor=white)
![Node.js](https://img.shields.io/badge/Runtime-Node.js%2024.x-339933?style=flat-square&logo=node.js&logoColor=white)
![Express.js](https://img.shields.io/badge/Backend-Express.js-000000?style=flat-square&logo=express&logoColor=white)
![Frontend](https://img.shields.io/badge/Frontend-HTML5%20%7C%20CSS3%20%7C%20JS-E34F26?style=flat-square)
![Academic](https://img.shields.io/badge/SIT-HCL%20SQL%20Mini%20Project-1E3A5F?style=flat-square)

**Category:** Full-Stack Relational Database & Hospitality Management System  
**Institution:** Siddaganga Institute of Technology — Department of Artificial Intelligence & Data Science  
**Class:** B1 | **Team:** 3

---

## Table of Contents
- [1. Project Overview](#1-project-overview)
- [2. Problem Statement & Proposed Solution](#2-problem-statement--proposed-solution)
- [3. Key Features](#3-key-features)
- [4. Technology Stack](#4-technology-stack)
- [5. System Architecture](#5-system-architecture)
- [6. Database Design & ER Diagram](#6-database-design--er-diagram)
- [7. SQL Concepts Implemented](#7-sql-concepts-implemented)
- [8. Application Modules](#8-application-modules)
- [9. API Documentation Overview](#9-api-documentation-overview)
- [10. Project Folder Structure](#10-project-folder-structure)
- [11. Prerequisites & Windows 11 Setup](#11-prerequisites--windows-11-setup)
- [12. Environment Variables](#12-environment-variables)
- [13. Running & Testing](#13-running--testing)
- [14. Sample Workflows](#14-sample-workflows)
- [15. Screenshots](#15-screenshots)
- [16. Project Team & Academic Context](#16-project-team--academic-context)
- [17. Limitations & Future Enhancements](#17-limitations--future-enhancements)
- [18. Documentation Index](#18-documentation-index)
- [19. Acknowledgements](#19-acknowledgements)

---

## 1. Project Overview
The **Hotel Reservation Management System** replaces manual paper-based hotel booking registers with an ACID-compliant **MySQL 8.0** database (`hotel_reservation_db`), a parameterized **Node.js + Express.js** REST API, and a modern **Vanilla HTML5/CSS3/JavaScript** admin dashboard (**GrandStay Hospitality Suite**). It is designed for hotel front-desk receptionists and administrators to manage room inventory, guest profiles, conflict-free reservations, itemized billing, and analytical SQL reports.

---

## 2. Problem Statement & Proposed Solution

### Problem Statement
Paper-based hotel booking leads to double bookings of the same room on overlapping dates, inaccurate room availability tracking, duplicate guest records, and manual billing calculation errors.

### Proposed Solution
- **3NF Relational Schema:** Separates `RoomType`, `Room`, `Customer`, and `Reservation` with primary keys, foreign keys, `UNIQUE` constraints, and `CHECK (check_out > check_in)`.
- **Transactional Double-Booking Prevention:** Uses MySQL transactions with `SELECT ... FOR UPDATE` row locking and date-overlap validation (`existing_check_in < requested_check_out AND existing_check_out > requested_check_in`), treating check-out dates as exclusive and ignoring `Cancelled` bookings.
- **Automated Billing:** Computes stay bills directly from `DATEDIFF(check_out, check_in) * price_per_night` via the SQL view `vw_customer_bill`.

---

## 3. Key Features
- **Dashboard:** Time-based welcome banner, 7 live KPI cards (Total/Available/Occupied/Maintenance rooms, Customers, Reservations, Revenue), animated occupancy & revenue charts, recent reservations, and occupancy/revenue breakdown tables.
- **Room Management:** Add rooms, search room numbers, filter by room type and status, update operational status (`Available`, `Occupied`, `Maintenance`), and check free rooms between two dates.
- **Customer Management:** Register customers with unique phone/email validation, edit details, search by name/phone/email, and view individual booking history modals.
- **Reservation Management:** 5-step booking workflow (`Customer → Dates → Room → Review Bill → Confirm`), live free-room lookup, estimated bill preview, conflict rejection (`409 Conflict`), and cancellation with confirmation dialog.
- **Billing:** `vw_customer_bill` ledger, customer/room filter, void indicator for cancelled bookings, itemized invoice modal, and print support (`window.print()`).
- **SQL Reports:** Live analytical tables for room-type demand/revenue, repeat customers, never-booked rooms, highest bill, current-month reservations, and above-average priced rooms.

---

## 4. Technology Stack
| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Database** | MySQL 8.0 (`InnoDB`) | 3NF relational storage, constraints, views, transactions |
| **DB Driver** | `mysql2` (`^3.26.0`) | Connection pooling, parameterized queries, TLS support |
| **Backend** | Node.js & Express.js | REST API, validation, transaction orchestration |
| **Config & CORS** | `dotenv`, `cors` | Environment loading and localhost CORS policy |
| **Frontend** | HTML5, CSS3, Vanilla JS | Responsive 6-module admin dashboard and charts |
| **Testing** | Node.js Test Runner (`node --test`) | Unit, API, security, concurrency, and perf tests |
| **Docs & Diagrams** | Markdown, Python (`matplotlib`, `python-docx`, `reportlab`, `openpyxl`) | ER diagram, academic report, and QA reports |

---

## 5. System Architecture

```mermaid
flowchart LR
    UI["Frontend Dashboard\n(HTML5 / CSS3 / Vanilla JS)"] -->|REST JSON over HTTP| API["Express.js REST API\n(Routes -> Controllers -> Middleware)"]
    API -->|Parameterized SQL + Transactions\nmysql2/promise + TLS| DB[("MySQL 8.0\nhotel_reservation_db")]
```

1. **Presentation Tier (`frontend/`):** Calls `/api/*` via `window.HotelAPI` (`frontend/js/api.js`) and renders live DOM tables, charts, and modals (`frontend/js/app.js`).
2. **Application Tier (`backend/`):** Validates inputs (`validators.js`), manages `FOR UPDATE` transactions (`reservationController.js`), and handles errors (`errorHandler.js`).
3. **Data Tier (`database/`):** Enforces schema constraints, executes joins/subqueries/views, and persists all records in `InnoDB`.

---

## 6. Database Design & ER Diagram

```mermaid
erDiagram
    RoomType ||--o{ Room : "classifies (1:N)"
    Room ||--o{ Reservation : "assigned_to (1:N)"
    Customer ||--o{ Reservation : "makes (1:N)"

    RoomType {
        INT type_id PK
        VARCHAR type_name UK
        DECIMAL price_per_night
    }
    Room {
        INT room_no PK
        INT type_id FK
        INT floor
        ENUM status
    }
    Customer {
        INT customer_id PK
        VARCHAR name
        VARCHAR phone UK
        VARCHAR email UK
    }
    Reservation {
        INT res_id PK
        INT customer_id FK
        INT room_no FK
        DATE check_in
        DATE check_out
        ENUM status
    }
```

- **Third Normal Form (3NF):** Every non-key attribute depends solely on its primary key (`price_per_night` lives in `RoomType`, avoiding transitive dependency in `Room` or `Reservation`).
- **Referential Integrity:** All foreign keys use `ON UPDATE CASCADE ON DELETE RESTRICT`.
- Detailed schema notes: [Database_Design.md](docs/Database_Design.md) | High-res diagram: [ER_Diagram.png](docs/ER_Diagram.png).

---

## 7. SQL Concepts Implemented
All 10 compulsory queries ([database/queries.sql](database/queries.sql)) and the bonus query ([database/bonus_query.sql](database/bonus_query.sql)):

| # | SQL Concept | Purpose in Project |
| :--- | :--- | :--- |
| 1 | `INNER JOIN` + `ORDER BY` | List available rooms of a given type (`Deluxe`) sorted by `room_no` |
| 2 | `DATEDIFF()` | Calculate bill (`DATEDIFF(check_out, check_in) * price_per_night`) |
| 3 | `LEFT JOIN` + `GROUP BY` | Count reservations per room type |
| 4 | `GROUP BY` + `HAVING` | Find repeat customers (`HAVING COUNT(r.res_id) > 1`) |
| 5 | Multi-table `INNER JOIN` | Display reservation + customer + room + room type details |
| 6 | `LEFT JOIN` + `IS NULL` | Find rooms never booked (`WHERE r.res_id IS NULL`) |
| 7 | Scalar Subquery (`MAX`) | Find the customer with the highest non-cancelled bill |
| 8 | Date Filtering (`YEAR`/`MONTH`/`CURDATE`) | Find reservations for the current month |
| 9 | Scalar Subquery (`AVG`) | Find rooms priced above average |
| 10 | `CREATE VIEW` | `vw_customer_bill` standardized billing view |
| Bonus | Date-Overlap Subquery | Free rooms between two dates (`check_in < @out AND check_out > @in`) |

---

## 8. Application Modules
1. **Dashboard:** KPIs, occupancy & revenue charts, recent bookings, occupancy/revenue tables.
2. **Room Management:** Add rooms, search by room number, filter by type/status, update status, date-range availability check.
3. **Customer Management:** Register/edit customers, search, initials avatars, booking history modal.
4. **Reservations:** 5-step stepper, room-type filter, free-room lookup, estimated bill, double-booking guard, cancellation.
5. **Billing:** `vw_customer_bill` ledger, search, voided cancelled bills, printable itemized invoices.
6. **SQL Reports:** Live analytical tables powered by `/api/reports`.

---

## 9. API Documentation Overview
Full specification: [API_Documentation.md](docs/API_Documentation.md).

- **Health & Dashboard:** `GET /api/health`, `GET /api/dashboard`
- **Rooms:** `GET /api/room-types`, `GET /api/rooms`, `POST /api/rooms`, `PATCH /api/rooms/:roomNo/status`
- **Customers:** `GET /api/customers`, `GET /api/customers/:id`, `POST /api/customers`, `PUT /api/customers/:id`
- **Reservations:** `GET /api/reservations`, `POST /api/reservations`, `PATCH /api/reservations/:id/cancel`, `GET /api/reservations/:id/bill`
- **Billing & Reports:** `GET /api/billing`, `GET /api/reports`

---

## 10. Project Folder Structure
```text
Hotel Reservation Management System/
├── database/
│   ├── schema.sql
│   ├── seed.sql
│   ├── queries.sql
│   ├── bonus_query.sql
│   ├── run_all_queries.js
│   └── query_results/
├── backend/
│   ├── src/
│   │   ├── config/db.js
│   │   ├── controllers/
│   │   ├── middleware/errorHandler.js
│   │   ├── routes/api.js
│   │   ├── utils/validators.js
│   │   └── app.js
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── assets/hotel-hero.svg
│   ├── css/styles.css
│   ├── js/
│   │   ├── api.js
│   │   └── app.js
│   └── index.html
├── docs/
│   ├── QA_Report/
│   ├── screenshots/
│   ├── README.md
│   └── *.md
├── tests/
│   ├── validators.test.js
│   ├── api.test.js
│   ├── qa_audit.test.js
│   └── Test_Cases.md
├── .gitignore
├── package.json
├── PROGRESS.md
└── README.md
```

---

## 11. Prerequisites & Windows 11 Setup
- **Node.js** `v20+` (verified on `v24.22.3`) and **npm** (`11.19.1`)
- **MySQL Server 8.0** (`MySQL80` service running on port `3306`)

```powershell
# 1. Open project folder
cd "c:\Projects\Hotel Reservation Management System"

# 2. Install backend dependencies
cd backend
npm install
cd ..

# 3. Configure environment variables (set your real MySQL root password)
Copy-Item backend\.env.example backend\.env
notepad backend\.env

# 4. Create schema and insert sample data
npm run db:setup

# 5. Execute all 10 SQL queries + bonus query
npm run db:queries
```

---

## 12. Environment Variables
Configured in `backend/.env` (excluded from Git via `.gitignore`; template in [backend/.env.example](backend/.env.example)):

| Variable | Example / Placeholder | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | Express HTTP server port |
| `MYSQL_HOST` | `localhost` | MySQL server hostname |
| `MYSQL_PORT` | `3306` | MySQL server port |
| `MYSQL_USER` | `root` | MySQL username |
| `MYSQL_PASSWORD` | `your_mysql_password_here` | Local MySQL password (never commit real passwords) |
| `MYSQL_DATABASE` | `hotel_reservation_db` | Target database name |

---

## 13. Running & Testing
```powershell
# Start the full-stack application (http://localhost:3000)
npm start

# Run automated unit, API, security, concurrency & performance tests
npm test
node --test tests/qa_audit.test.js
```
**Observed Test Results:** `20/20` automated tests pass (`validators.test.js`: 5, `api.test.js`: 9, `qa_audit.test.js`: 6) using a mocked `mysql2` pool. Live MySQL execution (`npm run db:setup` / `npm run db:queries`) requires replacing the placeholder password in `backend/.env`.

---

## 14. Sample Workflows
1. **Register Customer:** Open **Customer Management**, enter Name, Phone, Email → **Register Customer** (duplicate phone/email returns `409`).
2. **Add Room:** Open **Room Management**, enter Room #, Type, Floor, Status → **Add Room**.
3. **Create Reservation:** Open **Reservations**, select Customer & Dates → **Find Available Rooms for Dates** → select Room → review estimated bill → **Confirm Booking**.
4. **Cancel Reservation:** Click **Cancel** in Reservation History and confirm the dialog.
5. **Generate Invoice:** Open **Billing** → click **View** → click **Print Invoice**.
6. **View SQL Reports:** Open **SQL Reports** for live Query 3, 4, 6, 7, 8, and 9 outputs.

---

## 15. Screenshots
- Verified ER Diagram: [docs/ER_Diagram.png](docs/ER_Diagram.png) (also in [docs/screenshots/01_ER_Diagram.png](docs/screenshots/01_ER_Diagram.png)).
- Live UI and MySQL Workbench screenshots should be saved under `docs/screenshots/` after configuring `backend/.env` (see [Demonstration_Guide.md](docs/Demonstration_Guide.md)).

---

## 16. Project Team & Academic Context
- **Institution:** Siddaganga Institute of Technology, Tumakuru
- **Department:** Artificial Intelligence & Data Science (Class B1 — Team 3)
- **Course Context:** HCL SQL Training Mini Project
- **Members:**
  1. Bindudhara D (`1SI24AD011`)
  2. Chethan Kumar (`1SI24AD013`)
  3. Chirag P (`1SI24AD014`)
  4. Darshini (`1SI24AD015`)

---

## 17. Limitations & Future Enhancements
- **Current Limitations:** No staff login/RBAC authentication; live MySQL execution requires configuring local `MYSQL_PASSWORD` in `backend/.env`.
- **Future Enhancements:** Role-based staff authentication, automated email confirmations, dynamic seasonal pricing, and direct server-side PDF invoice downloads.

---

## 18. Documentation Index
Browse the full documentation hub at [docs/README.md](docs/README.md):
- [Project Overview](docs/PROJECT_OVERVIEW.md) | [Requirements Analysis](docs/Requirements_Analysis.md) | [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Database Design](docs/Database_Design.md) | [SQL Queries Documentation](docs/SQL_Queries_Documentation.md) | [API Documentation](docs/API_Documentation.md)
- [Frontend Documentation](docs/FRONTEND_DOCUMENTATION.md) | [Testing Documentation](docs/TESTING_DOCUMENTATION.md) | [Security Documentation](docs/SECURITY_DOCUMENTATION.md)
- [User Guide](docs/USER_GUIDE.md) | [Developer Guide](docs/DEVELOPER_GUIDE.md) | [Demonstration Guide](docs/Demonstration_Guide.md)
- [FAQ](docs/FAQ.md) | [Changelog](docs/CHANGELOG.md) | [Contributing](docs/CONTRIBUTING.md)
- [QA Reports Folder](docs/QA_Report/Executive_Summary.md)

---

## 19. Acknowledgements
Siddaganga Institute of Technology (Department of AI & DS), HCL SQL Training mentors, and the open-source MySQL, Node.js, and Express.js communities.
