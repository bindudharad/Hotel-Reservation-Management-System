# Phase 4: SQL Queries Documentation

This document details all **10 compulsory SQL queries** and the **Bonus date-overlap availability query** for `hotel_reservation_db`.

> **Verified Live Execution:** All 10 compulsory SQL queries ([`database/queries.sql`](../database/queries.sql)) and the Bonus query ([`database/bonus_query.sql`](../database/bonus_query.sql)) were executed live against **MySQL `8.4.13`** on **`localhost:3307`** (`hotel_reservation_db`) via `npm run db:queries`. Complete formatted outputs are saved in [`database/query_results/all_results.md`](../database/query_results/all_results.md).

---

## Query 1: Available Rooms of a Given Type Sorted by Room Number
- **Objective:** Retrieve all rooms of a specific type (`'Deluxe'`) that are currently `'Available'`, ordered ascending by `room_no`.
- **SQL Syntax:**
```sql
SELECT rm.room_no, rt.type_name, rm.floor, rt.price_per_night, rm.status
FROM Room rm
INNER JOIN RoomType rt ON rm.type_id = rt.type_id
WHERE rt.type_name = 'Deluxe' AND rm.status = 'Available'
ORDER BY rm.room_no ASC;
```
- **Explanation:** Joins `Room` with `RoomType` on `type_id`, filters by `type_name = 'Deluxe'` and `status = 'Available'`, and sorts numerically by `room_no`.
- **Expected Result (from `seed.sql`):** Rooms `201`, `203`, `204` (`202` is `Occupied`).

---

## Query 2: Calculate the Bill for Every Reservation
- **Objective:** Compute the total stay cost for every reservation using `DATEDIFF(check_out, check_in) * price_per_night`.
- **SQL Syntax:**
```sql
SELECT r.res_id, c.name AS customer_name, r.room_no, rt.type_name,
       r.check_in, r.check_out,
       DATEDIFF(r.check_out, r.check_in) AS nights,
       rt.price_per_night,
       (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS bill_amount,
       r.status
FROM Reservation r
INNER JOIN Customer c  ON r.customer_id = c.customer_id
INNER JOIN Room rm     ON r.room_no = rm.room_no
INNER JOIN RoomType rt ON rm.type_id = rt.type_id
ORDER BY r.res_id ASC;
```
- **Explanation:** Joins all 4 tables and uses MySQL's `DATEDIFF(check_out, check_in)` to determine nights stayed, multiplied by `RoomType.price_per_night`.
- **Expected Result:** 11 rows (`res_id` 1–11) with calculated `nights` (2–7) and `bill_amount` (e.g., `res_id=4`: 7 nights × 7500.00 = `52500.00`).

---

## Query 3: Number of Reservations per Room Type (`GROUP BY`)
- **Objective:** Count how many reservations each room type has received.
- **SQL Syntax:**
```sql
SELECT rt.type_id, rt.type_name, COUNT(r.res_id) AS total_reservations
FROM RoomType rt
LEFT JOIN Room rm       ON rt.type_id = rm.type_id
LEFT JOIN Reservation r ON rm.room_no = r.room_no
GROUP BY rt.type_id, rt.type_name
ORDER BY total_reservations DESC, rt.type_name ASC;
```
- **Explanation:** Uses `LEFT JOIN` from `RoomType` through `Room` to `Reservation` so even room types with zero bookings are included, then aggregates with `COUNT(r.res_id)`.
- **Expected Result:** `Deluxe`: 4, `Standard`: 3, `Executive Suite`: 3, `Presidential Suite`: 1.

---

## Query 4: Customers with More Than One Reservation (`GROUP BY` & `HAVING`)
- **Objective:** Identify repeat customers who have made more than 1 reservation.
- **SQL Syntax:**
```sql
SELECT c.customer_id, c.name, c.phone, c.email, COUNT(r.res_id) AS reservation_count
FROM Customer c
INNER JOIN Reservation r ON c.customer_id = r.customer_id
GROUP BY c.customer_id, c.name, c.phone, c.email
HAVING COUNT(r.res_id) > 1
ORDER BY reservation_count DESC, c.name ASC;
```
- **Explanation:** Groups reservations by customer and applies `HAVING COUNT(r.res_id) > 1` after aggregation.
- **Expected Result:** Aarav Sharma (3 reservations), Priya Nair (2), Rohan Verma (2).

---

## Query 5: Full Reservation Details (`JOIN`)
- **Objective:** Display complete booking records combining `Reservation`, `Customer`, `Room`, and `RoomType`.
- **SQL Syntax:**
```sql
SELECT r.res_id, c.customer_id, c.name AS customer_name, c.phone,
       rm.room_no, rm.floor, rt.type_name, rt.price_per_night,
       r.check_in, r.check_out, r.status
FROM Reservation r
INNER JOIN Customer c  ON r.customer_id = c.customer_id
INNER JOIN Room rm     ON r.room_no = rm.room_no
INNER JOIN RoomType rt ON rm.type_id = rt.type_id
ORDER BY r.check_in DESC, r.res_id DESC;
```
- **Explanation:** Performs a 4-table inner join to produce a denormalized operational view of all bookings.
- **Expected Result:** All 11 reservation rows sorted newest first.

---

## Query 6: Rooms Never Booked (`LEFT JOIN` and `IS NULL`)
- **Objective:** Find physical rooms that have zero rows in `Reservation`.
- **SQL Syntax:**
```sql
SELECT rm.room_no, rt.type_name, rm.floor, rt.price_per_night, rm.status
FROM Room rm
INNER JOIN RoomType rt  ON rm.type_id = rt.type_id
LEFT JOIN Reservation r ON rm.room_no = r.room_no
WHERE r.res_id IS NULL
ORDER BY rm.room_no ASC;
```
- **Explanation:** `LEFT JOIN` retains all rooms; rooms without matching reservations have `NULL` for `r.res_id`.
- **Expected Result:** Rooms `103`, `104`, `203`, `402`.

---

## Query 7: Customer with the Highest Bill (Subquery)
- **Objective:** Find the customer(s) associated with the highest non-cancelled reservation bill.
- **SQL Syntax:**
```sql
SELECT c.customer_id, c.name, c.email, r.res_id, r.room_no,
       (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS bill_amount
FROM Reservation r
INNER JOIN Customer c  ON r.customer_id = c.customer_id
INNER JOIN Room rm     ON r.room_no = rm.room_no
INNER JOIN RoomType rt ON rm.type_id = rt.type_id
WHERE r.status <> 'Cancelled'
  AND (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) = (
      SELECT MAX(DATEDIFF(r2.check_out, r2.check_in) * rt2.price_per_night)
      FROM Reservation r2
      INNER JOIN Room rm2     ON r2.room_no = rm2.room_no
      INNER JOIN RoomType rt2 ON rm2.type_id = rt2.type_id
      WHERE r2.status <> 'Cancelled'
  );
```
- **Explanation:** Uses a scalar subquery to find `MAX(bill)` across active/completed reservations and matches the outer query to that maximum (automatically returning all tied rows if two reservations share the same maximum bill).
- **Alternative Interpretation (Cumulative Customer Spending):** If an examiner asks for the customer with the highest *total* spending across all stays, replace the per-reservation `MAX(...)` with a `GROUP BY c.customer_id` + `SUM(...)` subquery:
  ```sql
  SELECT c.customer_id, c.name, SUM(DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS total_spent
  FROM Customer c
  JOIN Reservation r ON c.customer_id = r.customer_id
  JOIN Room rm ON r.room_no = rm.room_no
  JOIN RoomType rt ON rm.type_id = rt.type_id
  WHERE r.status <> 'Cancelled'
  GROUP BY c.customer_id, c.name
  HAVING total_spent = (
    SELECT MAX(cust_total) FROM (
      SELECT SUM(DATEDIFF(r2.check_out, r2.check_in) * rt2.price_per_night) AS cust_total
      FROM Reservation r2 JOIN Room rm2 ON r2.room_no = rm2.room_no JOIN RoomType rt2 ON rm2.type_id = rt2.type_id
      WHERE r2.status <> 'Cancelled' GROUP BY r2.customer_id
    ) t
  );
  ```
- **Expected Result:** Ananya Kulkarni (`res_id = 4`, Room `401`, `52500.00`).

---

## Query 8: Reservations for the Current Month (Date Filtering)
- **Objective:** List all reservations whose `check_in` falls in the current calendar month and year.
- **SQL Syntax:**
```sql
SELECT r.res_id, c.name AS customer_name, r.room_no, rt.type_name,
       r.check_in, r.check_out, r.status
FROM Reservation r
INNER JOIN Customer c  ON r.customer_id = c.customer_id
INNER JOIN Room rm     ON r.room_no = rm.room_no
INNER JOIN RoomType rt ON rm.type_id = rt.type_id
WHERE YEAR(r.check_in) = YEAR(CURDATE())
  AND MONTH(r.check_in) = MONTH(CURDATE())
ORDER BY r.check_in ASC;
```
- **Explanation:** Filters `check_in` using `YEAR(CURDATE())` and `MONTH(CURDATE())`.
- **Expected Result:** 7 reservations (`res_id` 5–11) anchored to the current month in `seed.sql`.

---

## Query 9: Rooms Priced Above Average (Subquery)
- **Objective:** Find rooms whose `price_per_night` exceeds the average nightly price across `RoomType`.
- **SQL Syntax:**
```sql
SELECT rm.room_no, rt.type_name, rm.floor, rt.price_per_night, rm.status
FROM Room rm
INNER JOIN RoomType rt ON rm.type_id = rt.type_id
WHERE rt.price_per_night > (SELECT AVG(price_per_night) FROM RoomType)
ORDER BY rt.price_per_night DESC, rm.room_no ASC;
```
- **Explanation:** Subquery computes `AVG(price_per_night) = 5125.00`; outer query returns rooms above `5125.00`.
- **Expected Result:** Executive Suite (`301`, `302` at `6500.00`) and Presidential Suite (`401`, `402` at `7500.00`).

---

## Query 10: SQL View `vw_customer_bill`
- **Objective:** Encapsulate the 4-table billing join and `DATEDIFF` calculation into a reusable view.
- **SQL Syntax:**
```sql
CREATE OR REPLACE VIEW vw_customer_bill AS
SELECT r.res_id, c.customer_id, c.name AS customer_name, c.phone, c.email,
       rm.room_no, rt.type_name, r.check_in, r.check_out,
       DATEDIFF(r.check_out, r.check_in) AS total_nights,
       rt.price_per_night,
       (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS total_bill,
       r.status AS reservation_status
FROM Reservation r
INNER JOIN Customer c  ON r.customer_id = c.customer_id
INNER JOIN Room rm     ON r.room_no = rm.room_no
INNER JOIN RoomType rt ON rm.type_id = rt.type_id;
```
- **Expected Result:** `SELECT * FROM vw_customer_bill` returns all 11 billing rows cleanly.

---

## Bonus Query: Free Rooms Between Two Dates (Overlap Logic)
- **Objective:** Find all non-maintenance rooms free between `@req_check_in` and `@req_check_out`, treating check-out dates as exclusive and ignoring `'Cancelled'` bookings.
- **Overlap Condition:**
  `r.check_in < @req_check_out AND r.check_out > @req_check_in`
- **Expected Result (for 12th–15th of current month):**
  - Room `101` (Cancelled 12th–15th) → **FREE**
  - Room `201` (Confirmed 15th–18th, exclusive check-out on 15th) → **FREE**
  - Room `204` (Confirmed 10th–12th, exclusive check-out on 12th) → **FREE**
  - Room `104` (Maintenance) → **EXCLUDED**


---

## Additional MySQL DBMS Operations (`database/operations_demo.sql`)

To cover the complete academic DBMS syllabus safely without altering `hotel_reservation_db`, [`database/operations_demo.sql`](../database/operations_demo.sql) executes inside an isolated database named **`hotel_dbms_demo`**:
- **DDL:** `CREATE DATABASE`, `CREATE TABLE` (with PK, FK, `UNIQUE`, `CHECK`), `ALTER TABLE` (`ADD COLUMN`, `MODIFY COLUMN`), `CREATE INDEX`, `DROP TABLE` (on temporary `DemoAuditLog`).
- **DML:** `INSERT`, `UPDATE`, safe `DELETE` (on cancelled demo row).
- **DQL:** `SELECT`, `WHERE`, `ORDER BY`, `DISTINCT`.
- **Advanced Queries:** `INNER JOIN`, `LEFT JOIN`, `RIGHT JOIN`, `GROUP BY`, `HAVING`, Aggregates (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`), Subqueries, and `CREATE OR REPLACE VIEW`.
- **Transactions:** `START TRANSACTION`, `COMMIT` (atomic reservation + audit log), and `ROLLBACK` (verified non-persistence).

---

## MongoDB Operations Demonstration (`mongodb/operations_demo.js`)

All 14 required MongoDB operations were executed live against `hotel_nosql_db.service_requests` via `npm run mongo:demo` (`node mongodb/operations_demo.js`):

| # | Operation | Verified Live Result |
| :--- | :--- | :--- |
| 1 | `createIndex()` | Created `uq_service_request_id` (unique) and `idx_sr_status_priority_created` |
| 2 | `insertOne()` | Inserted `SR_DEMO_01` (`acknowledged: true`) |
| 3 | `insertMany()` | Inserted `SR_DEMO_02`, `SR_DEMO_03` (`insertedCount: 2`) |
| 4 | `find()` | Returned all 8 documents (5 seeded + 3 demo) |
| 5 | `findOne()` | Fetched `SR_DEMO_01` (`room_no: 102`, `Housekeeping`, `Pending`) |
| 6 | Projection | Returned `{ request_id, room_no, category, priority, status }` excluding `_id` |
| 7 | Filtering | Found `Pending` requests with `priority` in `['High', 'Urgent']` (`SR_DEMO_03`, `SR1005`) |
| 8–9 | `sort()` + `limit(3)` | Returned latest 3 documents ordered by `created_at: -1` |
| 10 | `updateOne()` | Updated `SR_DEMO_01` to `In Progress` (`matchedCount: 1, modifiedCount: 1`) |
| 11 | `updateMany()` | Updated `SR_DEMO_02` and `SR_DEMO_03` to `Completed` (`matchedCount: 2, modifiedCount: 2`) |
| 12 | `countDocuments()` | `totalCount: 8`, `pendingCount: 3` |
| 13 | `aggregate()` | Grouped by `category` with `total_requests` and `pending_requests` across 6 categories |
| 14 | `deleteOne()` | Safely deleted temporary `SR_DEMO_01` (`deletedCount: 1`), preserving real records `SR1001`–`SR1005` |
