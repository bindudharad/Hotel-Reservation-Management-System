-- ============================================================================
-- Hotel Reservation Management System - Complete MySQL 8.x DBMS Operations Demo
-- Isolated Demo Database: hotel_dbms_demo
--
-- SAFETY NOTICE:
--   All DDL (CREATE/ALTER/DROP) and destructive DML (DELETE) demonstrations
--   execute ONLY inside the isolated `hotel_dbms_demo` database so that
--   the production `hotel_reservation_db` database and its records are NEVER
--   modified or dropped.
--
-- Sections Covered:
--   1. DDL (CREATE DATABASE, CREATE TABLE, ALTER TABLE, DROP TABLE)
--   2. Constraints & Database Features (PK, FK, UNIQUE, CHECK, INDEX, VIEW)
--   3. DML (INSERT, UPDATE, DELETE)
--   4. DQL (SELECT, WHERE, ORDER BY, DISTINCT)
--   5. Advanced Queries (INNER JOIN, LEFT JOIN, RIGHT JOIN, GROUP BY, HAVING,
--      Aggregate Functions, Subqueries)
--   6. Transaction Control (START TRANSACTION, COMMIT, ROLLBACK)
-- ============================================================================

-- ============================================================================
-- SECTION 1: DDL — CREATE DATABASE & CREATE TABLE (with PK, FK, UNIQUE, CHECK)
-- ============================================================================

-- Purpose: Create a clean, isolated demonstration database.
-- Expected Output: Query OK, 1 row affected (or 0 if already exists).
CREATE DATABASE IF NOT EXISTS hotel_dbms_demo
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE hotel_dbms_demo;

-- Clean slate inside the isolated demo database for idempotent re-execution
DROP VIEW IF EXISTS vw_demo_booking_summary;
DROP TABLE IF EXISTS DemoAuditLog;
DROP TABLE IF EXISTS DemoReservation;
DROP TABLE IF EXISTS DemoRoom;
DROP TABLE IF EXISTS DemoCustomer;
DROP TABLE IF EXISTS DemoRoomType;

-- Purpose: Demonstrate PRIMARY KEY, UNIQUE, and CHECK constraints.
-- Expected Output: Table `DemoRoomType` created.
CREATE TABLE DemoRoomType (
    type_id         INT            NOT NULL AUTO_INCREMENT,
    type_name       VARCHAR(50)    NOT NULL,
    price_per_night DECIMAL(10, 2) NOT NULL,
    CONSTRAINT pk_demo_roomtype PRIMARY KEY (type_id),
    CONSTRAINT uq_demo_roomtype_name UNIQUE (type_name),
    CONSTRAINT chk_demo_roomtype_price CHECK (price_per_night > 0)
) ENGINE=InnoDB;

-- Purpose: Demonstrate FOREIGN KEY with ON UPDATE CASCADE / ON DELETE RESTRICT.
-- Expected Output: Table `DemoRoom` created referencing `DemoRoomType`.
CREATE TABLE DemoRoom (
    room_no INT NOT NULL,
    type_id INT NOT NULL,
    floor   INT NOT NULL,
    status  ENUM('Available', 'Occupied', 'Maintenance') NOT NULL DEFAULT 'Available',
    CONSTRAINT pk_demo_room PRIMARY KEY (room_no),
    CONSTRAINT fk_demo_room_type FOREIGN KEY (type_id)
        REFERENCES DemoRoomType(type_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_demo_room_no CHECK (room_no > 0),
    CONSTRAINT chk_demo_room_floor CHECK (floor >= 0)
) ENGINE=InnoDB;

-- Purpose: Demonstrate multiple UNIQUE constraints (phone and email).
-- Expected Output: Table `DemoCustomer` created.
CREATE TABLE DemoCustomer (
    customer_id INT          NOT NULL AUTO_INCREMENT,
    name        VARCHAR(100) NOT NULL,
    phone       VARCHAR(15)  NOT NULL,
    email       VARCHAR(100) NOT NULL,
    CONSTRAINT pk_demo_customer PRIMARY KEY (customer_id),
    CONSTRAINT uq_demo_customer_phone UNIQUE (phone),
    CONSTRAINT uq_demo_customer_email UNIQUE (email)
) ENGINE=InnoDB;

-- Purpose: Demonstrate multi-table FOREIGN KEYS and date-range CHECK constraint.
-- Expected Output: Table `DemoReservation` created.
CREATE TABLE DemoReservation (
    res_id      INT  NOT NULL AUTO_INCREMENT,
    customer_id INT  NOT NULL,
    room_no     INT  NOT NULL,
    check_in    DATE NOT NULL,
    check_out   DATE NOT NULL,
    status      ENUM('Confirmed', 'CheckedIn', 'CheckedOut', 'Cancelled') NOT NULL DEFAULT 'Confirmed',
    CONSTRAINT pk_demo_reservation PRIMARY KEY (res_id),
    CONSTRAINT fk_demo_res_customer FOREIGN KEY (customer_id)
        REFERENCES DemoCustomer(customer_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_demo_res_room FOREIGN KEY (room_no)
        REFERENCES DemoRoom(room_no)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_demo_res_dates CHECK (check_out > check_in)
) ENGINE=InnoDB;

-- Purpose: Create a temporary table to demonstrate ALTER TABLE and DROP TABLE.
-- Expected Output: Table `DemoAuditLog` created.
CREATE TABLE DemoAuditLog (
    log_id     INT          NOT NULL AUTO_INCREMENT,
    action     VARCHAR(100) NOT NULL,
    created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_demo_audit PRIMARY KEY (log_id)
) ENGINE=InnoDB;

-- Purpose: Demonstrate ALTER TABLE (ADD COLUMN and MODIFY COLUMN).
-- Expected Output: `actor` column added and `action` resized to VARCHAR(150).
ALTER TABLE DemoAuditLog
    ADD COLUMN actor VARCHAR(60) NOT NULL DEFAULT 'system',
    MODIFY COLUMN action VARCHAR(150) NOT NULL;

-- Purpose: Demonstrate CREATE INDEX for faster lookups on room_no and status.
-- Expected Output: Secondary indexes created on `DemoRoom` and `DemoReservation`.
CREATE INDEX idx_demo_room_type_status ON DemoRoom (type_id, status);
CREATE INDEX idx_demo_res_dates        ON DemoReservation (room_no, status, check_in, check_out);

-- ============================================================================
-- SECTION 2: DML — INSERT, UPDATE, DELETE
-- ============================================================================

-- Purpose: Insert test room categories into DemoRoomType.
-- Expected Output: 4 rows inserted.
INSERT INTO DemoRoomType (type_id, type_name, price_per_night) VALUES
(1, 'Standard',           2500.00),
(2, 'Deluxe',             4000.00),
(3, 'Executive Suite',    6500.00),
(4, 'Presidential Suite', 7500.00);

-- Purpose: Insert sample rooms across 4 floors.
-- Expected Output: 6 rows inserted.
INSERT INTO DemoRoom (room_no, type_id, floor, status) VALUES
(101, 1, 1, 'Available'),
(102, 1, 1, 'Available'),
(201, 2, 2, 'Available'),
(202, 2, 2, 'Maintenance'),
(301, 3, 3, 'Available'),
(401, 4, 4, 'Available');

-- Purpose: Insert sample guests.
-- Expected Output: 4 rows inserted.
INSERT INTO DemoCustomer (customer_id, name, phone, email) VALUES
(1, 'Aarav Sharma',    '9845011223', 'aarav.demo@example.com'),
(2, 'Priya Nair',      '9845022334', 'priya.demo@example.com'),
(3, 'Rohan Verma',     '9845033445', 'rohan.demo@example.com'),
(4, 'Ananya Kulkarni', '9845044556', 'ananya.demo@example.com');

-- Purpose: Insert sample reservations including a temporary row for DELETE demo.
-- Expected Output: 5 rows inserted.
INSERT INTO DemoReservation (res_id, customer_id, room_no, check_in, check_out, status) VALUES
(1, 1, 101, '2026-12-01', '2026-12-04', 'CheckedOut'),
(2, 1, 201, '2026-12-10', '2026-12-13', 'Confirmed'),
(3, 2, 301, '2026-12-12', '2026-12-16', 'CheckedIn'),
(4, 3, 401, '2026-12-18', '2026-12-22', 'Confirmed'),
(5, 4, 102, '2026-12-25', '2026-12-27', 'Cancelled');

-- Purpose: Demonstrate UPDATE — advance Reservation #2 from Confirmed to CheckedIn.
-- Expected Output: 1 row matched, 1 row changed.
UPDATE DemoReservation
SET status = 'CheckedIn'
WHERE res_id = 2 AND status = 'Confirmed';

-- Purpose: Demonstrate safe DELETE on a cancelled test reservation in demo DB.
-- Expected Output: 1 row deleted (res_id = 5).
DELETE FROM DemoReservation
WHERE res_id = 5 AND status = 'Cancelled';

-- ============================================================================
-- SECTION 3: DQL — SELECT, WHERE, ORDER BY, DISTINCT
-- ============================================================================

-- Purpose: Retrieve all available rooms sorted by floor and room number.
-- Expected Output: 5 rooms (excludes room 202 which is under Maintenance).
SELECT room_no, floor, status
FROM DemoRoom
WHERE status = 'Available'
ORDER BY floor ASC, room_no ASC;

-- Purpose: Demonstrate DISTINCT to list unique operational room statuses.
-- Expected Output: 'Available', 'Maintenance'.
SELECT DISTINCT status AS unique_room_statuses
FROM DemoRoom
ORDER BY status ASC;

-- ============================================================================
-- SECTION 4: ADVANCED QUERIES — JOINS, AGGREGATES, GROUP BY, HAVING, SUBQUERIES
-- ============================================================================

-- 4A. INNER JOIN
-- Purpose: Combine reservation, customer, room, and room type details.
-- Expected Output: 4 rows showing complete booking and bill information.
SELECT
    r.res_id,
    c.name AS customer_name,
    rm.room_no,
    rt.type_name,
    DATEDIFF(r.check_out, r.check_in) AS nights,
    (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS total_bill,
    r.status
FROM DemoReservation r
INNER JOIN DemoCustomer c  ON r.customer_id = c.customer_id
INNER JOIN DemoRoom rm     ON r.room_no = rm.room_no
INNER JOIN DemoRoomType rt ON rm.type_id = rt.type_id
ORDER BY r.res_id ASC;

-- 4B. LEFT JOIN
-- Purpose: Find all rooms including those that have never been booked (r.res_id IS NULL).
-- Expected Output: Rooms 102 and 202 appear with NULL res_id.
SELECT
    rm.room_no,
    rt.type_name,
    rm.status,
    r.res_id
FROM DemoRoom rm
INNER JOIN DemoRoomType rt    ON rm.type_id = rt.type_id
LEFT JOIN DemoReservation r   ON rm.room_no = r.room_no
ORDER BY rm.room_no ASC;

-- 4C. RIGHT JOIN
-- Purpose: Ensure every room category appears even if it has zero matching bookings.
-- Expected Output: All 4 room types with their associated room numbers.
SELECT
    rt.type_name,
    rt.price_per_night,
    rm.room_no
FROM DemoRoom rm
RIGHT JOIN DemoRoomType rt ON rm.type_id = rt.type_id
ORDER BY rt.price_per_night ASC, rm.room_no ASC;

-- 4D. Aggregate Functions (COUNT, SUM, AVG, MIN, MAX)
-- Purpose: Compute pricing and billing statistics across all non-cancelled stays.
-- Expected Output: 1 summary row with booking count, total value, avg, min, max bill.
SELECT
    COUNT(*) AS total_bookings,
    SUM(DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS total_revenue_value,
    ROUND(AVG(DATEDIFF(r.check_out, r.check_in) * rt.price_per_night), 2) AS avg_bill,
    MIN(DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS min_bill,
    MAX(DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS max_bill
FROM DemoReservation r
INNER JOIN DemoRoom rm     ON r.room_no = rm.room_no
INNER JOIN DemoRoomType rt ON rm.type_id = rt.type_id
WHERE r.status <> 'Cancelled';

-- 4E. GROUP BY + HAVING
-- Purpose: Identify repeat customers who hold more than 1 reservation.
-- Expected Output: Customer #1 (Aarav Sharma) with reservation_count = 2.
SELECT
    c.customer_id,
    c.name,
    COUNT(r.res_id) AS reservation_count
FROM DemoCustomer c
INNER JOIN DemoReservation r ON c.customer_id = r.customer_id
GROUP BY c.customer_id, c.name
HAVING COUNT(r.res_id) > 1
ORDER BY reservation_count DESC;

-- 4F. Subquery
-- Purpose: List rooms whose nightly tariff exceeds the average room type price.
-- Expected Output: Rooms 301 (6500) and 401 (7500), above average 5125.00.
SELECT
    rm.room_no,
    rt.type_name,
    rt.price_per_night
FROM DemoRoom rm
INNER JOIN DemoRoomType rt ON rm.type_id = rt.type_id
WHERE rt.price_per_night > (
    SELECT AVG(price_per_night) FROM DemoRoomType
)
ORDER BY rt.price_per_night DESC;

-- ============================================================================
-- SECTION 5: VIEWS
-- ============================================================================

-- Purpose: Create a reusable SQL VIEW for billing summaries.
-- Expected Output: View `vw_demo_booking_summary` created and queried.
CREATE OR REPLACE VIEW vw_demo_booking_summary AS
SELECT
    r.res_id,
    c.name AS customer_name,
    rm.room_no,
    rt.type_name,
    r.check_in,
    r.check_out,
    DATEDIFF(r.check_out, r.check_in) AS total_nights,
    (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS total_bill,
    r.status
FROM DemoReservation r
INNER JOIN DemoCustomer c  ON r.customer_id = c.customer_id
INNER JOIN DemoRoom rm     ON r.room_no = rm.room_no
INNER JOIN DemoRoomType rt ON rm.type_id = rt.type_id;

SELECT * FROM vw_demo_booking_summary ORDER BY res_id ASC;

-- ============================================================================
-- SECTION 6: TRANSACTIONS — START TRANSACTION, COMMIT, ROLLBACK
-- ============================================================================

-- 6A. COMMIT Demonstration
-- Purpose: Atomically insert a new reservation and log the audit entry.
-- Expected Output: Both inserts are permanently saved inside `hotel_dbms_demo`.
START TRANSACTION;
INSERT INTO DemoReservation (customer_id, room_no, check_in, check_out, status)
VALUES (4, 102, '2026-12-28', '2026-12-30', 'Confirmed');
INSERT INTO DemoAuditLog (action, actor)
VALUES ('Created reservation for customer 4 in room 102', 'front_desk');
COMMIT;

-- Verify committed record exists:
SELECT * FROM DemoAuditLog;

-- 6B. ROLLBACK Demonstration
-- Purpose: Demonstrate undoing an uncommitted update so no partial change persists.
-- Expected Output: Room 101 remains 'Available' after ROLLBACK.
START TRANSACTION;
UPDATE DemoRoom SET status = 'Maintenance' WHERE room_no = 101;
-- Simulate error or operator abort:
ROLLBACK;

-- Verify Room 101 is still 'Available':
SELECT room_no, status FROM DemoRoom WHERE room_no = 101;

-- ============================================================================
-- SECTION 7: DDL CLEANUP — DROP TABLE (on temporary demo table only)
-- ============================================================================

-- Purpose: Demonstrate DROP TABLE safely on the temporary audit table.
-- Expected Output: Table `DemoAuditLog` dropped; core demo tables remain intact.
DROP TABLE IF EXISTS DemoAuditLog;
SHOW TABLES;
