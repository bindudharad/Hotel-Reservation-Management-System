# System Architecture — Hotel Reservation Management System

**Navigation:** [Documentation Index](README.md) | [API Docs](API_Documentation.md) | [Database Design](Database_Design.md)

---

## 1. Overall 3-Tier Architecture

```mermaid
flowchart TB
    subgraph Presentation["Presentation Layer (frontend/)"]
        HTML["index.html (6 SPA Sections)"]
        CSS["css/styles.css (Design Tokens & Responsive Grid)"]
        JS["js/api.js + js/app.js (HotelAPI & DOM Controllers)"]
    end

    subgraph Application["Application Layer (backend/)"]
        APP["src/app.js (CORS, Security Headers, Static Files)"]
        ROUTES["src/routes/api.js (16 REST Endpoints)"]
        CTRL["src/controllers/* (Room, Customer, Reservation, Report)"]
        VAL["src/utils/validators.js"]
        ERR["src/middleware/errorHandler.js"]
    end

    subgraph Data["Data Layer (MySQL 8.0)"]
        POOL["src/config/db.js (mysql2/promise + TLS Pool)"]
        DB[("hotel_reservation_db\nRoomType | Room | Customer | Reservation | vw_customer_bill")]
    end

    JS -->|HTTP/JSON /api/*| APP
    APP --> ROUTES --> CTRL
    CTRL --> VAL
    CTRL --> POOL --> DB
    APP --> ERR
```

---

## 2. Layer Responsibilities
1. **Frontend Architecture (`frontend/`):**
   - Single-page multi-section layout (`section-dashboard`, `section-rooms`, `section-customers`, `section-reservations`, `section-billing`, `section-reports`) controlled by `switchSection()`.
   - `frontend/js/api.js` wraps `fetch('/api/...')` with unified JSON error handling.
2. **Backend Architecture (`backend/`):**
   - `server.js` loads `backend/.env` and starts `app.js` on `PORT` (default `3000`).
   - Controllers execute parameterized SQL queries via `pool.query()` or transactional `pool.getConnection()`.
   - `errorHandler.js` maps unknown `/api/*` paths to `404` and database connectivity errors (`ECONNREFUSED`, `ER_ACCESS_DENIED_ERROR`) to `503` without leaking credentials.
3. **Database Architecture (`database/`):**
   - `InnoDB` engine with `utf8mb4_unicode_ci` collation, composite index `idx_res_room_dates` for overlap queries, and `vw_customer_bill` for standardized billing.

---

## 3. Booking Transaction Data Flow

```mermaid
sequenceDiagram
    participant UI as Frontend (app.js)
    participant API as reservationController.js
    participant DB as MySQL 8.0 (InnoDB)

    UI->>API: POST /api/reservations {customer_id, room_no, check_in, check_out}
    API->>API: Validate IDs & check_out > check_in
    API->>DB: BEGIN TRANSACTION
    API->>DB: SELECT Customer WHERE customer_id = ?
    API->>DB: SELECT Room WHERE room_no = ? FOR UPDATE
    alt Room is Maintenance
        API->>DB: ROLLBACK
        API-->>UI: 409 Conflict
    else Check Overlap
        API->>DB: SELECT Reservation WHERE room_no = ? AND status <> 'Cancelled' AND check_in < ? AND check_out > ?
        alt Overlap Found
            API->>DB: ROLLBACK
            API-->>UI: 409 Conflict
        else Room Free
            API->>DB: INSERT INTO Reservation ...
            API->>DB: COMMIT
            API->>DB: SELECT * FROM vw_customer_bill WHERE res_id = ?
            API-->>UI: 201 Created + Bill Record
        end
    end
```
