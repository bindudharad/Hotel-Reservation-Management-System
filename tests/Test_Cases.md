# Phase 7: Test Cases & Verification Matrix

| TC # | Test Scenario | Input / Action | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| TC-01 | Customer registration | `POST /api/customers` with valid name, phone, email | `201 Created`, customer returned | Verified (API test) |
| TC-02 | Duplicate customer email/phone | `POST /api/customers` with existing email/phone | `409 Conflict` / MySQL `ER_DUP_ENTRY` | Verified (API test) |
| TC-03 | Room creation | `POST /api/rooms` with `room_no=205`, `type_id=2`, `floor=2` | `201 Created`, room added | Verified (API test) |
| TC-04 | Room type selection | `GET /api/room-types` & `GET /api/rooms?type_id=2` | Returns matching rooms sorted by `room_no` | Verified (Controller + SQL) |
| TC-05 | Valid reservation | `POST /api/reservations` on free room with `check_out > check_in` | `201 Created`, transaction committed | Verified (API test) |
| TC-06 | Invalid reservation dates | `check_out <= check_in` | `400 Bad Request` + MySQL `CHECK (check_out > check_in)` | Verified (Unit + API test) |
| TC-07 | Double-booking prevention | Overlapping dates on same `room_no` | `409 Conflict`, transaction rolled back | Verified (Unit + API test) |
| TC-08 | Reservation cancellation | `PATCH /api/reservations/:id/cancel` | Status updated to `'Cancelled'`; room freed | Verified (API test) |
| TC-09 | Bill calculation | `DATEDIFF('2026-11-28','2026-11-21') * 7500` | 7 nights = `52500.00` | Verified (Unit + API test) |
| TC-10 | Room availability (Bonus) | `GET /api/rooms?check_in=...&check_out=...` | Excludes Maintenance & overlapping non-cancelled bookings | Verified (Unit + API test) |
| TC-11 | Monthly reservation filter | `GET /api/reservations?month=current` | Filters `YEAR(check_in)=YEAR(CURDATE()) AND MONTH(...)` | Verified (Controller + SQL) |
| TC-12 | All 10 compulsory SQL queries | `database/queries.sql` | All 10 queries written and syntax-checked | Pending local MySQL password |
| TC-13 | Bonus overlap query | `database/bonus_query.sql` | Exclusive check-out & cancelled exclusion | Verified (Unit + SQL) |
| TC-14 | View `vw_customer_bill` | `CREATE VIEW vw_customer_bill` in `schema.sql` | Standardized billing view queried by API | Verified (API + SQL) |
| TC-15 | Empty result handling | Query returning `[]` | `200 OK` with `data: []`; UI shows friendly empty state | Verified (API test) |
