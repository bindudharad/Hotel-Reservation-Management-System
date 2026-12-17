# Phase 2: Database Design & Normalization

## 1. Schema Overview (`hotel_reservation_db`)
The database is designed in **Third Normal Form (3NF)** using four core tables to eliminate data redundancy, prevent update anomalies, and guarantee referential integrity.

| Table | Purpose | Primary Key | Foreign Keys |
| :--- | :--- | :--- | :--- |
| `RoomType` | Stores room categories and nightly rates | `type_id` | — |
| `Room` | Stores physical rooms, floor, and operational status | `room_no` | `type_id` → `RoomType(type_id)` |
| `Customer` | Stores guest contact details | `customer_id` | — |
| `Reservation` | Stores bookings, stay dates, and booking lifecycle | `res_id` | `customer_id` → `Customer(customer_id)`, `room_no` → `Room(room_no)` |
| `app_users` | Stores persistent bcrypt-hashed login accounts (`OWNER` / `CUSTOMER`) via `auth_migration.sql` | `user_id` | `customer_id` → `Customer(customer_id)` (nullable, `UNIQUE`) |

---

## 2. Relationships & Cardinality
1. **`RoomType` → `Room` (1 : N):**
   - One `RoomType` (e.g., *Deluxe*, *Suite*) classifies zero or more `Room` records.
   - Each `Room` belongs to exactly one `RoomType`.
   - Referential action: `ON UPDATE CASCADE ON DELETE RESTRICT` (prevents deleting a room type that still has rooms).
2. **`Room` → `Reservation` (1 : N):**
   - One `Room` can have many historical or upcoming `Reservation` records.
   - Each `Reservation` is assigned to exactly one `Room`.
   - Referential action: `ON UPDATE CASCADE ON DELETE RESTRICT`.
3. **`Customer` → `Reservation` (1 : N):**
   - One `Customer` can make one or more `Reservation` records.
   - Each `Reservation` belongs to exactly one `Customer`.
   - Referential action: `ON UPDATE CASCADE ON DELETE RESTRICT`.

---

## 3. Normalization Justification (1NF → 2NF → 3NF)
- **1NF:** All attributes hold atomic values (no repeating groups or multi-valued fields).
- **2NF:** All tables with surrogate/single-column primary keys (`type_id`, `room_no`, `customer_id`, `res_id`) have full functional dependency on their primary key.
- **3NF:** Nightly rate (`price_per_night`) is stored in `RoomType` rather than `Room` or `Reservation`, eliminating transitive dependency (`room_no -> type_id -> price_per_night`) and ensuring price updates apply consistently.

### Design Decision: Historical Price Snapshot
The official 4-table academic schema (`RoomType`, `Room`, `Customer`, `Reservation`) stores `price_per_night` solely in `RoomType`, so `vw_customer_bill` computes `DATEDIFF(check_out, check_in) * RoomType.price_per_night` dynamically. This preserves strict 3NF and matches the required schema without adding extra columns. In a production deployment where room rates change frequently over time, a `booked_price DECIMAL(10,2)` snapshot column on `Reservation` should be added so historical invoices remain immutable after rate revisions.

---

## 4. Constraints & Indexing Strategy
- **CHECK Constraints:**
  - `chk_roomtype_price`: `price_per_night > 0`
  - `chk_room_floor`: `floor >= 0`
  - `chk_reservation_dates`: `check_out > check_in`
- **UNIQUE Constraints:**
  - `RoomType.type_name`
  - `Customer.phone`
  - `Customer.email`
- **Indexes:**
  - `idx_room_type_status` on `Room(type_id, status)` for fast room filtering.
  - `idx_res_room_dates` on `Reservation(room_no, status, check_in, check_out)` for fast date-overlap availability checks.
  - `idx_res_customer` on `Reservation(customer_id)` for fast customer history lookups.
  - `idx_res_checkin` on `Reservation(check_in)` for monthly reservation queries.


---

## 5. Hybrid Secondary Database: MongoDB (`hotel_nosql_db`)

To demonstrate polyglot/hybrid DBMS architecture without disturbing or duplicating relational hotel transactions, **MongoDB** is integrated as a secondary NoSQL document store dedicated exclusively to **Guest Service Requests**.

### Database & Collection Boundary
- **MySQL 8.0 (`hotel_reservation_db`):** Owns all core transactional entities (`RoomType`, `Room`, `Customer`, `Reservation`) and billing (`vw_customer_bill`).
- **MongoDB (`hotel_nosql_db`):** Owns a single collection, `service_requests`, linked logically via `reservation_id` and `room_no`.

### `service_requests` Document Schema (`$jsonSchema` Validated)
```json
{
  "request_id": "SR1001",
  "reservation_id": 6,
  "room_no": 102,
  "category": "Housekeeping",
  "description": "Request for extra towels and hypoallergenic pillows",
  "priority": "Medium",
  "status": "Pending",
  "created_at": "2026-12-16T00:00:00.000Z",
  "updated_at": "2026-12-16T00:00:00.000Z"
}
```

- **Allowed `category` values:** `Housekeeping`, `Room Service`, `Maintenance`, `Concierge`, `Laundry`, `IT Support`.
- **Allowed `priority` values:** `Low`, `Medium`, `High`, `Urgent`.
- **Allowed `status` values:** `Pending`, `In Progress`, `Completed`, `Cancelled`.

### MongoDB Indexes
| Index Name | Keys | Options | Purpose |
| :--- | :--- | :--- | :--- |
| `uq_service_request_id` | `{ request_id: 1 }` | `unique: true` | Guarantees unique service request IDs |
| `idx_sr_status_priority_created` | `{ status: 1, priority: 1, created_at: -1 }` | — | Fast filtering & sorting of pending/urgent tickets |
| `idx_sr_room_reservation` | `{ room_no: 1, reservation_id: 1 }` | — | Fast lookup of requests by room or booking |

---

## 6. Consistent Rule: Room Status vs. Reservation Status
- **Source of Truth for Date-Range Availability:** The `Reservation` table (`status <> 'Cancelled'` with `check_in < req_check_out AND check_out > req_check_in`) governs date-specific room availability and live dashboard occupancy.
### Physical Operational State (`Room.status`)
  - `Maintenance` rooms cannot be booked (`409 Conflict`) and cannot be checked into.
  - Checking in a `Confirmed` reservation (`PATCH /api/reservations/:id/check-in`) atomically sets `Reservation.status = 'CheckedIn'` and `Room.status = 'Occupied'`.
  - Checking out a `CheckedIn` reservation (`PATCH /api/reservations/:id/check-out`) atomically sets `Reservation.status = 'CheckedOut'` and restores `Room.status = 'Available'` (unless the room is under `Maintenance`).
  - Manual room status updates (`PATCH /api/rooms/:roomNo/status`, `PUT /api/rooms/:roomNo`, `POST /api/rooms`) reject setting a room to `Occupied` without an active `CheckedIn` reservation (`409 Conflict`), and reject marking a room `Maintenance` or `Available` while a guest is actively `CheckedIn` (`409 Conflict`).

---

## 8. Persistent Authentication Table (`app_users`)
Added non-destructively by [`database/auth_migration.sql`](../database/auth_migration.sql) and seeded idempotently by [`database/seed_auth.js`](../database/seed_auth.js):
- `user_id` (`INT AUTO_INCREMENT PRIMARY KEY`)
- `email` (`VARCHAR(100) UNIQUE NOT NULL`)
- `password_hash` (`VARCHAR(255) NOT NULL` — `bcryptjs` 10 rounds)
- `role` (`ENUM('OWNER', 'CUSTOMER') NOT NULL DEFAULT 'CUSTOMER'`)
- `customer_id` (`INT NULL UNIQUE` FK → `Customer(customer_id) ON UPDATE CASCADE ON DELETE RESTRICT`)
- `created_at`, `updated_at` (`TIMESTAMP`)

---

## 7. Isolated MySQL DBMS Operations Demo (`hotel_dbms_demo`)
The script [`database/operations_demo.sql`](../database/operations_demo.sql) demonstrates DDL (`CREATE DATABASE`, `CREATE TABLE`, `ALTER TABLE`, `DROP TABLE`), DML (`INSERT`, `UPDATE`, `DELETE`), DQL (`SELECT`, `WHERE`, `ORDER BY`, `DISTINCT`), JOINs (`INNER`, `LEFT`, `RIGHT`), Aggregates (`GROUP BY`, `HAVING`, `COUNT/SUM/AVG/MIN/MAX`), Subqueries, Views, Constraints, Indexes, and Transactions (`START TRANSACTION`, `COMMIT`, `ROLLBACK`) exclusively inside the isolated `hotel_dbms_demo` database so production records in `hotel_reservation_db` are never altered.
