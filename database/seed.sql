-- ============================================================================
-- Hotel Reservation Management System - Sample Seed Data
-- Database: hotel_reservation_db
-- Covers all 10 required queries + bonus date-overlap availability query.
-- ============================================================================

USE hotel_reservation_db;

-- Clear existing data in safe order
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE Reservation;
TRUNCATE TABLE Room;
TRUNCATE TABLE Customer;
TRUNCATE TABLE RoomType;
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. RoomType (4 distinct tiers & prices; average price = 5125.00)
-- ----------------------------------------------------------------------------
INSERT INTO RoomType (type_id, type_name, price_per_night) VALUES
(1, 'Standard',           2500.00),
(2, 'Deluxe',             4000.00),
(3, 'Executive Suite',    6500.00),
(4, 'Presidential Suite', 7500.00);

-- ----------------------------------------------------------------------------
-- 2. Room (12 rooms across 4 floors; includes Available, Occupied, Maintenance,
--    and rooms 103, 203, 402 that have NEVER been booked for Query 6)
-- ----------------------------------------------------------------------------
INSERT INTO Room (room_no, type_id, floor, status) VALUES
(101, 1, 1, 'Available'),
(102, 1, 1, 'Occupied'),
(103, 1, 1, 'Available'),     -- Never booked
(104, 1, 1, 'Maintenance'),   -- Under maintenance
(201, 2, 2, 'Available'),
(202, 2, 2, 'Occupied'),
(203, 2, 2, 'Available'),     -- Never booked
(204, 2, 2, 'Available'),
(301, 3, 3, 'Available'),
(302, 3, 3, 'Occupied'),
(401, 4, 4, 'Available'),
(402, 4, 4, 'Available');     -- Never booked

-- ----------------------------------------------------------------------------
-- 3. Customer (7 customers; Customers 1, 2, 3 have multiple reservations)
-- ----------------------------------------------------------------------------
INSERT INTO Customer (customer_id, name, phone, email) VALUES
(1, 'Aarav Sharma',    '9845011223', 'aarav.sharma@example.com'),
(2, 'Priya Nair',      '9845022334', 'priya.nair@example.com'),
(3, 'Rohan Verma',     '9845033445', 'rohan.verma@example.com'),
(4, 'Ananya Kulkarni', '9845044556', 'ananya.k@example.com'),
(5, 'Vikram Joshi',    '9845055667', 'vikram.joshi@example.com'),
(6, 'Sneha Reddy',     '9845066778', 'sneha.reddy@example.com'),
(7, 'Karthik Rao',     '9845077889', 'karthik.rao@example.com');

-- ----------------------------------------------------------------------------
-- 4. Reservation (11 bookings across past, current month, and upcoming dates)
--    Uses relative dates from CURDATE() for current-month entries so Query 8
--    always returns active current-month reservations regardless of run date.
-- ----------------------------------------------------------------------------
INSERT INTO Reservation (res_id, customer_id, room_no, check_in, check_out, status) VALUES
-- Past completed stays (2026-11)
(1,  1, 101, '2026-11-02', '2026-11-05', 'CheckedOut'),   -- 3 nights * 2500 = 7500
(2,  2, 201, '2026-11-10', '2026-11-14', 'CheckedOut'),   -- 4 nights * 4000 = 16000
(3,  3, 301, '2026-11-15', '2026-11-20', 'CheckedOut'),   -- 5 nights * 6500 = 32500
(4,  4, 401, '2026-11-21', '2026-11-28', 'CheckedOut'),   -- 7 nights * 7500 = 52500 (Highest bill)

-- Current month reservations (anchored to first day of current month)
(5,  1, 102, DATE_FORMAT(CURDATE(), '%Y-%m-02'), DATE_FORMAT(CURDATE(), '%Y-%m-05'), 'CheckedIn'),   -- 3 nights
(6,  2, 202, DATE_FORMAT(CURDATE(), '%Y-%m-04'), DATE_FORMAT(CURDATE(), '%Y-%m-08'), 'CheckedIn'),   -- 4 nights
(7,  3, 302, DATE_FORMAT(CURDATE(), '%Y-%m-06'), DATE_FORMAT(CURDATE(), '%Y-%m-11'), 'Confirmed'),   -- 5 nights
(8,  5, 204, DATE_FORMAT(CURDATE(), '%Y-%m-10'), DATE_FORMAT(CURDATE(), '%Y-%m-12'), 'Confirmed'),   -- 2 nights
(9,  6, 101, DATE_FORMAT(CURDATE(), '%Y-%m-12'), DATE_FORMAT(CURDATE(), '%Y-%m-15'), 'Cancelled'),   -- Cancelled (does not block!)
(10, 1, 201, DATE_FORMAT(CURDATE(), '%Y-%m-15'), DATE_FORMAT(CURDATE(), '%Y-%m-18'), 'Confirmed'),   -- 3 nights (Customer 1's 3rd booking)
(11, 7, 301, DATE_FORMAT(CURDATE(), '%Y-%m-18'), DATE_FORMAT(CURDATE(), '%Y-%m-20'), 'Confirmed');   -- 2 nights
