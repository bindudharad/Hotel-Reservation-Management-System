-- ============================================================================
-- Hotel Reservation Management System - Sample Seed Data
-- Database: hotel_reservation_db
-- Covers all 10 required queries + bonus date-overlap availability query.
-- Operational Room.status is 'Available' or 'Maintenance'; live occupancy is
-- derived from active Reservation dates (check_in <= CURDATE() < check_out).
-- ============================================================================

USE hotel_reservation_db;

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
-- 2. Room (12 rooms across 4 floors; includes Available, Maintenance,
--    and rooms 103, 104, 203, 402 that have NEVER been booked for Query 6)
-- ----------------------------------------------------------------------------
INSERT INTO Room (room_no, type_id, floor, status) VALUES
(101, 1, 1, 'Available'),
(102, 1, 1, 'Available'),     -- Active stay today (CheckedIn)
(103, 1, 1, 'Available'),     -- Never booked
(104, 1, 1, 'Maintenance'),   -- Under maintenance (never booked)
(201, 2, 2, 'Available'),     -- Future Confirmed booking
(202, 2, 2, 'Available'),     -- Active stay today (CheckedIn)
(203, 2, 2, 'Available'),     -- Never booked
(204, 2, 2, 'Available'),     -- Recently CheckedOut
(301, 3, 3, 'Available'),     -- Future Confirmed booking
(302, 3, 3, 'Available'),     -- Future Confirmed booking
(401, 4, 4, 'Available'),     -- Past CheckedOut (highest bill)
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
-- 4. Reservation (11 bookings: 5 CheckedOut, 2 CheckedIn today, 3 Future Confirmed, 1 Cancelled)
-- ----------------------------------------------------------------------------
INSERT INTO Reservation (res_id, customer_id, room_no, check_in, check_out, status) VALUES
-- Historical completed stays
(1,  1, 101, '2026-11-02', '2026-11-05', 'CheckedOut'),   -- 3 nights * 2500 = 7500
(2,  2, 201, '2026-11-10', '2026-11-14', 'CheckedOut'),   -- 4 nights * 4000 = 16000
(3,  3, 301, '2026-11-15', '2026-11-20', 'CheckedOut'),   -- 5 nights * 6500 = 32500
(4,  4, 401, '2026-11-21', '2026-11-28', 'CheckedOut'),   -- 7 nights * 7500 = 52500 (Highest bill)

-- Completed stay earlier this month
(5,  5, 204, DATE_SUB(CURDATE(), INTERVAL 6 DAY), DATE_SUB(CURDATE(), INTERVAL 4 DAY), 'CheckedOut'), -- 2 nights * 4000 = 8000

-- Active stays overlapping CURDATE() (currently occupied)
(6,  1, 102, DATE_SUB(CURDATE(), INTERVAL 1 DAY), DATE_ADD(CURDATE(), INTERVAL 2 DAY), 'CheckedIn'),  -- 3 nights * 2500 = 7500
(7,  2, 202, CURDATE(),                           DATE_ADD(CURDATE(), INTERVAL 3 DAY), 'CheckedIn'),  -- 3 nights * 4000 = 12000

-- Future & cancelled reservations in current month window
(8,  6, 101, DATE_ADD(CURDATE(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL 5 DAY), 'Cancelled'),  -- Cancelled (does not block!)
(9,  3, 302, DATE_ADD(CURDATE(), INTERVAL 3 DAY), DATE_ADD(CURDATE(), INTERVAL 7 DAY), 'Confirmed'),  -- 4 nights * 6500 = 26000
(10, 1, 201, DATE_ADD(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 8 DAY), 'Confirmed'),  -- 3 nights * 4000 = 12000
(11, 7, 301, DATE_ADD(CURDATE(), INTERVAL 8 DAY), DATE_ADD(CURDATE(), INTERVAL 10 DAY), 'Confirmed'); -- 2 nights * 6500 = 13000
