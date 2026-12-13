# Phase 2: Database Design & Normalization

## 1. Schema Overview (`hotel_reservation_db`)
The database is designed in **Third Normal Form (3NF)** using four core tables to eliminate data redundancy, prevent update anomalies, and guarantee referential integrity.

| Table | Purpose | Primary Key | Foreign Keys |
| :--- | :--- | :--- | :--- |
| `RoomType` | Stores room categories and nightly rates | `type_id` | — |
| `Room` | Stores physical rooms, floor, and operational status | `room_no` | `type_id` → `RoomType(type_id)` |
| `Customer` | Stores guest contact details | `customer_id` | — |
| `Reservation` | Stores bookings, stay dates, and booking lifecycle | `res_id` | `customer_id` → `Customer(customer_id)`, `room_no` → `Room(room_no)` |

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
