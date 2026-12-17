# System Architecture — Hotel Reservation Management System

**Navigation:** [Documentation Index](README.md) | [API Docs](API_Documentation.md) | [Database Design](Database_Design.md)

---

## 1. Hybrid 3-Tier Architecture (MySQL 8.4 + MongoDB + RBAC)

```mermaid
flowchart TB
    subgraph Presentation["Presentation Layer (frontend/)"]
        PUB["index.html + home.js (Public Showcase)"]
        AUTHUI["login.html + login.js (Owner / Customer / Register)"]
        CUSTUI["customer.html + customer.js (Guest Portal)"]
        OWNUI["owner.html + owner.js + app.js (Owner Portal & DBMS Ops)"]
        APIJS["js/api.js (HTTP-only Cookie + X-CSRF-Token Client)"]
    end

    subgraph Application["Application Layer (backend/)"]
        APP["src/app.js (CORS credentials, Security Headers)"]
        AUTHMW["src/middleware/authMiddleware.js (HttpOnly Cookie, CSRF, Rate Limit, RBAC)"]
        AUTHSVC["src/services/authService.js (MySQL app_users + bcryptjs + Sessions)"]
        ROUTES["src/routes/api.js"]
        CTRL["src/controllers/* (Auth, Public, CustomerPortal, Room, Customer, Reservation, Report, ServiceRequest, DbOps)"]
    end

    subgraph Data["Hybrid Data Layer (Independent Connections)"]
        POOL["src/config/db.js (mysql2/promise Pool on port 3307)"]
        MDB["src/config/mongodb.js -> mongodb/connection.js (MongoClient on 27017)"]
        MYSQL[("MySQL 8.4.13\nhotel_reservation_db\n(RoomType, Room, Customer, Reservation, app_users, vw_customer_bill)")]
        MONGO[("MongoDB\nhotel_nosql_db\n(service_requests)")]
    end

    PUB & AUTHUI & CUSTUI & OWNUI --> APIJS -->|HTTP + Cookies + X-CSRF-Token| APP
    APP --> AUTHMW --> ROUTES --> CTRL
    CTRL --> AUTHSVC --> POOL --> MYSQL
    CTRL --> POOL
    CTRL --> MDB --> MONGO
```

---

## 2. Layer Responsibilities & Security Boundaries
1. **Presentation Layer (`frontend/`):**
   - `index.html` fetches ONLY safe public catalog & pricing via `GET /api/public/overview` (never calls `/api/dashboard`).
   - `login.html` provides Customer Login, Owner Login, and Customer Registration. Dev autofill operates strictly when `DEMO_LOGIN_AUTOFILL=true` on localhost non-production.
   - `customer.html` and `owner.html` authenticate using HTTP-only `gs_token` cookies via `/api/auth/me` (no `localStorage` auth token storage) and attach `X-CSRF-Token` from `gs_csrf` on all state-changing calls.
2. **Application Layer (`backend/`):**
   - `authService.js` persists and verifies user accounts in MySQL `app_users` using `bcryptjs` (`10` salt rounds) and manages server-side sessions with expiration and immediate logout revocation.
   - `authMiddleware.js` enforces HTTP-only cookie verification (`401`), role-based access (`403`), double-submit CSRF checks (`403`), and login/register rate limiting (`429`).
   - **Independent Database Lifecycles:** `db.js` (MySQL port `3307`) and `mongodb.js` (`hotel_nosql_db`) operate independently so unavailability of MongoDB does not disrupt MySQL reservations or billing.
3. **Hybrid Data Layer (`database/` & `mongodb/`):**
   - **MySQL 8.4 (`InnoDB`):** Owns core hotel entities (`RoomType`, `Room`, `Customer`, `Reservation`), persistent auth (`app_users`), billing view (`vw_customer_bill`), and isolated demo schema (`hotel_dbms_demo`).
   - **MongoDB (`hotel_nosql_db`):** Owns `service_requests` with `$jsonSchema` validation and unique/compound indexes.

---

## 3. Reservation Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Confirmed : POST /api/reservations or /api/customer/reservations
    Confirmed --> CheckedIn : PATCH /check-in (Room -> Occupied)
    Confirmed --> Cancelled : PATCH /cancel
    CheckedIn --> CheckedOut : PATCH /check-out (Room -> Available)
    CheckedOut --> [*]
    Cancelled --> [*]
```
