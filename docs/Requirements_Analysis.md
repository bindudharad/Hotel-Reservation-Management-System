# Phase 1: Requirement Analysis and Planning

## 1. Project Identity
- **Project Title:** Hotel Reservation Management System
- **Academic Context:** HCL SQL Training Mini Project – Siddaganga Institute of Technology
- **Class:** AI & DS – B1
- **Team Number:** 3
- **Team Members:**
  1. Bindudhara D – 1SI24AD011
  2. Chethan Kumar – 1SI24AD013
  3. Chirag P – 1SI24AD014
  4. Darshini – 1SI24AD015

---

## 2. Problem Statement
Paper-based hotel booking systems suffer from manual entry errors, double bookings of the same room for overlapping dates, inconsistent room availability tracking, and billing calculation mistakes. This project builds a relational SQL database (`hotel_reservation_db`) in MySQL 8.x paired with a full-stack web application (Express.js + Vanilla HTML/CSS/JS) to manage room types, rooms, customers, reservations, and automated billing accurately.

---

## 3. Functional Requirements
1. **Room Type Management:**
   - View all room categories (`RoomType`) with their nightly rates (`price_per_night`).
2. **Room Management:**
   - View all rooms with room number, room type, floor, and operational status (`Available`, `Occupied`, `Maintenance`).
   - Add new rooms and update room operational status.
   - Filter rooms by type or check availability between two dates.
3. **Customer Management:**
   - Register new customers with unique email and phone validation.
   - View, search, and edit customer details.
   - View individual customer reservation history.
4. **Reservation Management:**
   - Create new reservations with server-side validation and transaction-based double-booking prevention.
   - Enforce `check_out > check_in`.
   - Reject bookings for rooms in `Maintenance` status.
   - Cancel existing reservations (cancelled reservations do not block future availability).
   - View reservation history with customer, room, and room type details.
5. **Billing:**
   - Automatically compute bill: `DATEDIFF(check_out, check_in) * price_per_night`.
   - Support the SQL view `vw_customer_bill` for standardized billing queries.
6. **Reports & Analytics:**
   - Generate reservation reports, room occupancy overview, revenue reports, room-type popularity reports, and customer booking reports.

---

## 4. Database Requirements & Entities

### Entities and Attributes
1. **RoomType**
   - `type_id` (INT, PK, AUTO_INCREMENT)
   - `type_name` (VARCHAR(50), NOT NULL, UNIQUE)
   - `price_per_night` (DECIMAL(10,2), NOT NULL, CHECK > 0)
2. **Room**
   - `room_no` (INT, PK)
   - `type_id` (INT, FK -> `RoomType.type_id`, NOT NULL)
   - `floor` (INT, NOT NULL, CHECK >= 0)
   - `status` (ENUM('Available', 'Occupied', 'Maintenance'), NOT NULL, DEFAULT 'Available')
3. **Customer**
   - `customer_id` (INT, PK, AUTO_INCREMENT)
   - `name` (VARCHAR(100), NOT NULL)
   - `phone` (VARCHAR(15), NOT NULL, UNIQUE)
   - `email` (VARCHAR(100), NOT NULL, UNIQUE)
4. **Reservation**
   - `res_id` (INT, PK, AUTO_INCREMENT)
   - `customer_id` (INT, FK -> `Customer.customer_id`, NOT NULL)
   - `room_no` (INT, FK -> `Room.room_no`, NOT NULL)
   - `check_in` (DATE, NOT NULL)
   - `check_out` (DATE, NOT NULL, CHECK (`check_out > check_in`))
   - `status` (ENUM('Confirmed', 'CheckedIn', 'CheckedOut', 'Cancelled'), NOT NULL, DEFAULT 'Confirmed')

---

## 5. Business Rules
1. **Date Validity:** Every reservation must satisfy `check_out > check_in` (minimum 1-night stay).
2. **Double-Booking Prevention:** Two active reservations (status not `'Cancelled'`) for the same `room_no` cannot overlap. Overlap condition:
   `existing_check_in < requested_check_out AND existing_check_out > requested_check_in`
3. **Exclusive Check-Out Date:** A new reservation may start on the exact `check_out` date of a previous reservation.
4. **Maintenance Exclusion:** Rooms with `status = 'Maintenance'` cannot be booked.
5. **Billing Formula:** `Bill = DATEDIFF(check_out, check_in) * price_per_night`.
6. **Referential Integrity:**
   - `Room.type_id` references `RoomType(type_id)` with `ON UPDATE CASCADE ON DELETE RESTRICT`.
   - `Reservation.customer_id` references `Customer(customer_id)` with `ON UPDATE CASCADE ON DELETE RESTRICT`.
   - `Reservation.room_no` references `Room(room_no)` with `ON UPDATE CASCADE ON DELETE RESTRICT`.

---

## 6. Required SQL Queries (10 Compulsory + 1 Bonus)
1. List available rooms of a given type sorted by room number.
2. Calculate the bill for every reservation (`DATEDIFF(check_out, check_in) * price_per_night`).
3. Find the number of reservations per room type using `GROUP BY`.
4. Find customers having more than one reservation using `GROUP BY` and `HAVING`.
5. Display reservation details containing customer + room + room type using `JOIN`.
6. Find rooms that have never been booked using `LEFT JOIN` and `IS NULL`.
7. Find the customer with the highest bill using a subquery.
8. Find reservations for the current month using date filtering.
9. Find rooms whose price is above the average price using a subquery.
10. Create the SQL view `vw_customer_bill`.
11. **Bonus:** Find rooms free between two given dates using date-overlap logic (`existing_check_in < requested_check_out AND existing_check_out > requested_check_in`), ignoring `'Cancelled'` reservations and rooms under `'Maintenance'`.

---

## 7. User Workflows
1. **Front Desk / Admin Dashboard:** View KPIs (total rooms, available rooms, maintenance rooms, customers, reservations, total revenue) and recent bookings.
2. **Add & Manage Rooms:** Register rooms under a `RoomType`, set floor, and toggle operational status.
3. **Register & Lookup Customers:** Add customers, search by name/phone/email, edit details, and inspect booking history.
4. **Book a Room:** Pick check-in/check-out dates -> check available rooms -> select customer & room -> confirm booking inside a MySQL transaction.
5. **Cancel & Bill:** Cancel a reservation if needed, or view itemized bills and export/print summaries.
6. **View Reports:** Inspect occupancy, revenue, room type demand, and repeat customer analytics.
