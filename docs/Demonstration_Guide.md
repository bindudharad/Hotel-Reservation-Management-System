# Lab Evaluation Demonstration Guide

**Project:** Hotel Reservation Management System  
**Team 3 | Class:** AI & DS – B1 | **Siddaganga Institute of Technology**

---

## Step-by-Step Demo Order (5–7 Minutes)

1. **ER Diagram & Relational Design (`docs/ER_Diagram.png`)**
   - Show the 4 tables (`RoomType`, `Room`, `Customer`, `Reservation`) in 3NF.
   - Explain the three `1:N` relationships, `CHECK (check_out > check_in)`, `UNIQUE(email, phone)`, and `ON DELETE RESTRICT`.

2. **MySQL 8.x Schema & Seed Data (`database/schema.sql`, `database/seed.sql`)**
   - Open MySQL Workbench or PowerShell CLI:
     ```sql
     USE hotel_reservation_db;
     SHOW TABLES;
     DESCRIBE Reservation;
     SELECT * FROM RoomType;
     SELECT * FROM Room;
     ```
   - Point out unbooked rooms (`103`, `203`, `402`), maintenance room (`104`), and current-month reservations.

3. **All 10 Compulsory SQL Queries + Bonus Query (`database/queries.sql`, `database/bonus_query.sql`)**
   - Run `npm run db:queries` or step through `queries.sql` in MySQL Workbench.
   - Highlight:
     - **Query 2 & 10:** `DATEDIFF(check_out, check_in) * price_per_night` and `vw_customer_bill`.
     - **Query 4:** `GROUP BY` + `HAVING COUNT(*) > 1` (repeat customers).
     - **Query 6:** `LEFT JOIN ... WHERE r.res_id IS NULL` (never-booked rooms).
     - **Query 7 & 9:** Subqueries (highest bill, above-average price).
     - **Bonus Query:** Overlap condition `check_in < @req_check_out AND check_out > @req_check_in`, ignoring `'Cancelled'` bookings and `'Maintenance'` rooms.

4. **Live Web Application (`http://localhost:3000`)**
   - **Dashboard:** Show live KPI cards, recent reservations, and occupancy by room type.
   - **Room Management:** Add a new room (e.g., `205`), change status, and test the date-range availability checker.
   - **Customer Management:** Register a new customer, test duplicate email validation, and open a customer's booking history modal.
   - **Reservations (Double-Booking Prevention):**
     - Try booking an already-reserved room for overlapping dates → show `409 Conflict` error toast.
     - Try booking on the exact check-out date of an existing booking → show it succeeds (exclusive check-out!).
     - Cancel a reservation → verify the room becomes available again for those dates.
   - **Billing:** Open `vw_customer_bill` ledger and click **View** on an invoice.
   - **SQL Reports:** Show all 6 live analytical tables on the Reports page.

---

## Screenshots Checklist (`docs/screenshots/`)
- [x] `01_ER_Diagram.png` (generated)
- [ ] `02_MySQL_Tables_and_Structures.png` (capture from MySQL Workbench / CLI after `npm run db:setup`)
- [ ] `03_Seed_Data_Records.png`
- [ ] `04_SQL_Queries_1_to_10_Outputs.png`
- [ ] `05_Bonus_Query_and_View.png`
- [ ] `06_Web_Dashboard.png`
- [ ] `07_Web_Rooms.png`
- [ ] `08_Web_Customers.png`
- [ ] `09_Web_Reservations.png`
- [ ] `10_Web_Billing.png`
- [ ] `11_Web_Reports.png`
