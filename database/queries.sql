-- ============================================================================
-- Hotel Reservation Management System - All 10 Required SQL Queries
-- Database: hotel_reservation_db
-- ============================================================================

USE hotel_reservation_db;

-- ----------------------------------------------------------------------------
-- Query 1: List available rooms of a given type sorted by room number.
-- Example type: 'Deluxe'
-- ----------------------------------------------------------------------------
SELECT
    rm.room_no,
    rt.type_name,
    rm.floor,
    rt.price_per_night,
    rm.status
FROM Room rm
INNER JOIN RoomType rt ON rm.type_id = rt.type_id
WHERE rt.type_name = 'Deluxe'
  AND rm.status = 'Available'
ORDER BY rm.room_no ASC;

-- ----------------------------------------------------------------------------
-- Query 2: Calculate the bill for every reservation:
--          Bill = DATEDIFF(check_out, check_in) * price_per_night
-- ----------------------------------------------------------------------------
SELECT
    r.res_id,
    c.name AS customer_name,
    r.room_no,
    rt.type_name,
    r.check_in,
    r.check_out,
    DATEDIFF(r.check_out, r.check_in) AS nights,
    rt.price_per_night,
    (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS bill_amount,
    r.status
FROM Reservation r
INNER JOIN Customer c  ON r.customer_id = c.customer_id
INNER JOIN Room rm     ON r.room_no = rm.room_no
INNER JOIN RoomType rt ON rm.type_id = rt.type_id
ORDER BY r.res_id ASC;

-- ----------------------------------------------------------------------------
-- Query 3: Find the number of reservations per room type using GROUP BY.
-- ----------------------------------------------------------------------------
SELECT
    rt.type_id,
    rt.type_name,
    COUNT(r.res_id) AS total_reservations
FROM RoomType rt
LEFT JOIN Room rm        ON rt.type_id = rm.type_id
LEFT JOIN Reservation r  ON rm.room_no = r.room_no
GROUP BY rt.type_id, rt.type_name
ORDER BY total_reservations DESC, rt.type_name ASC;

-- ----------------------------------------------------------------------------
-- Query 4: Find customers having more than one reservation using GROUP BY & HAVING.
-- ----------------------------------------------------------------------------
SELECT
    c.customer_id,
    c.name,
    c.phone,
    c.email,
    COUNT(r.res_id) AS reservation_count
FROM Customer c
INNER JOIN Reservation r ON c.customer_id = r.customer_id
GROUP BY c.customer_id, c.name, c.phone, c.email
HAVING COUNT(r.res_id) > 1
ORDER BY reservation_count DESC, c.name ASC;

-- ----------------------------------------------------------------------------
-- Query 5: Display reservation details containing customer + room + room type
--          using JOIN.
-- ----------------------------------------------------------------------------
SELECT
    r.res_id,
    c.customer_id,
    c.name AS customer_name,
    c.phone,
    rm.room_no,
    rm.floor,
    rt.type_name,
    rt.price_per_night,
    r.check_in,
    r.check_out,
    r.status
FROM Reservation r
INNER JOIN Customer c  ON r.customer_id = c.customer_id
INNER JOIN Room rm     ON r.room_no = rm.room_no
INNER JOIN RoomType rt ON rm.type_id = rt.type_id
ORDER BY r.check_in DESC, r.res_id DESC;

-- ----------------------------------------------------------------------------
-- Query 6: Find rooms that have never been booked using LEFT JOIN and IS NULL.
-- ----------------------------------------------------------------------------
SELECT
    rm.room_no,
    rt.type_name,
    rm.floor,
    rt.price_per_night,
    rm.status
FROM Room rm
INNER JOIN RoomType rt ON rm.type_id = rt.type_id
LEFT JOIN Reservation r ON rm.room_no = r.room_no
WHERE r.res_id IS NULL
ORDER BY rm.room_no ASC;

-- ----------------------------------------------------------------------------
-- Query 7: Find the customer with the highest bill using a subquery.
-- (Excludes cancelled reservations from billing leadership)
-- ----------------------------------------------------------------------------
SELECT
    c.customer_id,
    c.name,
    c.email,
    r.res_id,
    r.room_no,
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

-- ----------------------------------------------------------------------------
-- Query 8: Find reservations for the current month using date filtering.
-- ----------------------------------------------------------------------------
SELECT
    r.res_id,
    c.name AS customer_name,
    r.room_no,
    rt.type_name,
    r.check_in,
    r.check_out,
    r.status
FROM Reservation r
INNER JOIN Customer c  ON r.customer_id = c.customer_id
INNER JOIN Room rm     ON r.room_no = rm.room_no
INNER JOIN RoomType rt ON rm.type_id = rt.type_id
WHERE YEAR(r.check_in) = YEAR(CURDATE())
  AND MONTH(r.check_in) = MONTH(CURDATE())
ORDER BY r.check_in ASC;

-- ----------------------------------------------------------------------------
-- Query 9: Find rooms whose price is above the average price using a subquery.
-- ----------------------------------------------------------------------------
SELECT
    rm.room_no,
    rt.type_name,
    rm.floor,
    rt.price_per_night,
    rm.status
FROM Room rm
INNER JOIN RoomType rt ON rm.type_id = rt.type_id
WHERE rt.price_per_night > (
    SELECT AVG(price_per_night)
    FROM RoomType
)
ORDER BY rt.price_per_night DESC, rm.room_no ASC;

-- ----------------------------------------------------------------------------
-- Query 10: Query the SQL View vw_customer_bill
-- (View definition is also in schema.sql; included here with CREATE OR REPLACE)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_customer_bill AS
SELECT
    r.res_id,
    c.customer_id,
    c.name AS customer_name,
    c.phone,
    c.email,
    rm.room_no,
    rt.type_name,
    r.check_in,
    r.check_out,
    DATEDIFF(r.check_out, r.check_in) AS total_nights,
    rt.price_per_night,
    (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS total_bill,
    r.status AS reservation_status
FROM Reservation r
INNER JOIN Customer c  ON r.customer_id = c.customer_id
INNER JOIN Room rm     ON r.room_no = rm.room_no
INNER JOIN RoomType rt ON rm.type_id = rt.type_id;

SELECT * FROM vw_customer_bill ORDER BY res_id ASC;
