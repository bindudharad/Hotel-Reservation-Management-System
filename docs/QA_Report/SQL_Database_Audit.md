# SQL & Database Audit — Hotel Reservation Management System

## 1. Schema & Normalization Audit (`database/schema.sql`)
- **Engine & Charset:** `InnoDB`, `utf8mb4_unicode_ci`.
- **Tables Verified (Static Inspection):**
  1. `RoomType(type_id PK, type_name UK, price_per_night DECIMAL(10,2) CHECK > 0)`
  2. `Room(room_no PK, type_id FK, floor CHECK >= 0, status ENUM('Available','Occupied','Maintenance'))`
  3. `Customer(customer_id PK, name, phone UK, email UK)`
  4. `Reservation(res_id PK, customer_id FK, room_no FK, check_in DATE, check_out DATE, status ENUM(...), CHECK (check_out > check_in))`
- **3NF Compliance:** **PASS.** No repeating groups (1NF), full key dependency (2NF), and `price_per_night` isolated in `RoomType` rather than `Room` or `Reservation` (3NF).
- **Referential Integrity:** `ON UPDATE CASCADE ON DELETE RESTRICT` prevents orphan records or accidental deletion of referenced room types, rooms, or customers.

## 2. Query Logic Audit (`queries.sql` & `bonus_query.sql`)
- **Queries 1–10 & Bonus:** All 10 compulsory queries + `vw_customer_bill` + Bonus date-overlap query (`check_in < @req_check_out AND check_out > @req_check_in`, excluding `'Cancelled'` and `'Maintenance'`) are syntactically valid for MySQL 8.0.
- **Live MySQL Execution Status:** **BLOCKED** by `BUG-05` (`ERROR 1045`).
