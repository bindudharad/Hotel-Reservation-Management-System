# MySQL 8.x Query Execution Results

## Query 1: Available Deluxe Rooms Sorted by Room Number

```text
+---------+-----------+-------+-----------------+-----------+
| room_no | type_name | floor | price_per_night | status    |
+---------+-----------+-------+-----------------+-----------+
| 201     | Deluxe    | 2     | 4000.00         | Available |
| 202     | Deluxe    | 2     | 4000.00         | Available |
| 203     | Deluxe    | 2     | 4000.00         | Available |
| 204     | Deluxe    | 2     | 4000.00         | Available |
+---------+-----------+-------+-----------------+-----------+
(4 row(s))
```

## Query 2: Bill for Every Reservation

```text
+--------+-----------------+---------+--------------------+------------+------------+--------+-----------------+-------------+------------+
| res_id | customer_name   | room_no | type_name          | check_in   | check_out  | nights | price_per_night | bill_amount | status     |
+--------+-----------------+---------+--------------------+------------+------------+--------+-----------------+-------------+------------+
| 1      | Aarav Sharma    | 101     | Standard           | 2026-11-02 | 2026-11-05 | 3      | 2500.00         | 7500.00     | CheckedOut |
| 2      | Priya Nair      | 201     | Deluxe             | 2026-11-10 | 2026-11-14 | 4      | 4000.00         | 16000.00    | CheckedOut |
| 3      | Rohan Verma     | 301     | Executive Suite    | 2026-11-15 | 2026-11-20 | 5      | 6500.00         | 32500.00    | CheckedOut |
| 4      | Ananya Kulkarni | 401     | Presidential Suite | 2026-11-21 | 2026-11-28 | 7      | 7500.00         | 52500.00    | CheckedOut |
| 5      | Vikram Joshi    | 204     | Deluxe             | 2026-12-10 | 2026-12-12 | 2      | 4000.00         | 8000.00     | CheckedOut |
| 6      | Aarav Sharma    | 102     | Standard           | 2026-12-15 | 2026-12-18 | 3      | 2500.00         | 7500.00     | CheckedIn  |
| 7      | Priya Nair      | 202     | Deluxe             | 2026-12-16 | 2026-12-19 | 3      | 4000.00         | 12000.00    | CheckedIn  |
| 8      | Sneha Reddy     | 101     | Standard           | 2026-12-18 | 2026-12-21 | 3      | 2500.00         | 7500.00     | Cancelled  |
| 9      | Rohan Verma     | 302     | Executive Suite    | 2026-12-19 | 2026-12-23 | 4      | 6500.00         | 26000.00    | Confirmed  |
| 10     | Aarav Sharma    | 201     | Deluxe             | 2026-12-21 | 2026-12-24 | 3      | 4000.00         | 12000.00    | Confirmed  |
| 11     | Karthik Rao     | 301     | Executive Suite    | 2026-12-24 | 2026-12-26 | 2      | 6500.00         | 13000.00    | Confirmed  |
+--------+-----------------+---------+--------------------+------------+------------+--------+-----------------+-------------+------------+
(11 row(s))
```

## Query 3: Number of Reservations per Room Type (GROUP BY)

```text
+---------+--------------------+--------------------+
| type_id | type_name          | total_reservations |
+---------+--------------------+--------------------+
| 2       | Deluxe             | 4                  |
| 3       | Executive Suite    | 3                  |
| 1       | Standard           | 3                  |
| 4       | Presidential Suite | 1                  |
+---------+--------------------+--------------------+
(4 row(s))
```

## Query 4: Customers with > 1 Reservation (GROUP BY + HAVING)

```text
+-------------+--------------+------------+--------------------------+-------------------+
| customer_id | name         | phone      | email                    | reservation_count |
+-------------+--------------+------------+--------------------------+-------------------+
| 1           | Aarav Sharma | 9845011223 | aarav.sharma@example.com | 3                 |
| 2           | Priya Nair   | 9845022334 | priya.nair@example.com   | 2                 |
| 3           | Rohan Verma  | 9845033445 | rohan.verma@example.com  | 2                 |
+-------------+--------------+------------+--------------------------+-------------------+
(3 row(s))
```

## Query 5: Reservation Details (Customer + Room + RoomType JOIN)

```text
+--------+-------------+-----------------+------------+---------+-------+--------------------+-----------------+------------+------------+------------+
| res_id | customer_id | customer_name   | phone      | room_no | floor | type_name          | price_per_night | check_in   | check_out  | status     |
+--------+-------------+-----------------+------------+---------+-------+--------------------+-----------------+------------+------------+------------+
| 11     | 7           | Karthik Rao     | 9845077889 | 301     | 3     | Executive Suite    | 6500.00         | 2026-12-24 | 2026-12-26 | Confirmed  |
| 10     | 1           | Aarav Sharma    | 9845011223 | 201     | 2     | Deluxe             | 4000.00         | 2026-12-21 | 2026-12-24 | Confirmed  |
| 9      | 3           | Rohan Verma     | 9845033445 | 302     | 3     | Executive Suite    | 6500.00         | 2026-12-19 | 2026-12-23 | Confirmed  |
| 8      | 6           | Sneha Reddy     | 9845066778 | 101     | 1     | Standard           | 2500.00         | 2026-12-18 | 2026-12-21 | Cancelled  |
| 7      | 2           | Priya Nair      | 9845022334 | 202     | 2     | Deluxe             | 4000.00         | 2026-12-16 | 2026-12-19 | CheckedIn  |
| 6      | 1           | Aarav Sharma    | 9845011223 | 102     | 1     | Standard           | 2500.00         | 2026-12-15 | 2026-12-18 | CheckedIn  |
| 5      | 5           | Vikram Joshi    | 9845055667 | 204     | 2     | Deluxe             | 4000.00         | 2026-12-10 | 2026-12-12 | CheckedOut |
| 4      | 4           | Ananya Kulkarni | 9845044556 | 401     | 4     | Presidential Suite | 7500.00         | 2026-11-21 | 2026-11-28 | CheckedOut |
| 3      | 3           | Rohan Verma     | 9845033445 | 301     | 3     | Executive Suite    | 6500.00         | 2026-11-15 | 2026-11-20 | CheckedOut |
| 2      | 2           | Priya Nair      | 9845022334 | 201     | 2     | Deluxe             | 4000.00         | 2026-11-10 | 2026-11-14 | CheckedOut |
| 1      | 1           | Aarav Sharma    | 9845011223 | 101     | 1     | Standard           | 2500.00         | 2026-11-02 | 2026-11-05 | CheckedOut |
+--------+-------------+-----------------+------------+---------+-------+--------------------+-----------------+------------+------------+------------+
(11 row(s))
```

## Query 6: Rooms Never Booked (LEFT JOIN + IS NULL)

```text
+---------+--------------------+-------+-----------------+-------------+
| room_no | type_name          | floor | price_per_night | status      |
+---------+--------------------+-------+-----------------+-------------+
| 103     | Standard           | 1     | 2500.00         | Available   |
| 104     | Standard           | 1     | 2500.00         | Maintenance |
| 203     | Deluxe             | 2     | 4000.00         | Available   |
| 402     | Presidential Suite | 4     | 7500.00         | Available   |
+---------+--------------------+-------+-----------------+-------------+
(4 row(s))
```

## Query 7: Customer with Highest Bill (Subquery)

```text
+-------------+-----------------+----------------------+--------+---------+-------------+
| customer_id | name            | email                | res_id | room_no | bill_amount |
+-------------+-----------------+----------------------+--------+---------+-------------+
| 4           | Ananya Kulkarni | ananya.k@example.com | 4      | 401     | 52500.00    |
+-------------+-----------------+----------------------+--------+---------+-------------+
(1 row(s))
```

## Query 8: Reservations for Current Month

```text
+--------+---------------+---------+-----------------+------------+------------+------------+
| res_id | customer_name | room_no | type_name       | check_in   | check_out  | status     |
+--------+---------------+---------+-----------------+------------+------------+------------+
| 5      | Vikram Joshi  | 204     | Deluxe          | 2026-12-10 | 2026-12-12 | CheckedOut |
| 6      | Aarav Sharma  | 102     | Standard        | 2026-12-15 | 2026-12-18 | CheckedIn  |
| 7      | Priya Nair    | 202     | Deluxe          | 2026-12-16 | 2026-12-19 | CheckedIn  |
| 8      | Sneha Reddy   | 101     | Standard        | 2026-12-18 | 2026-12-21 | Cancelled  |
| 9      | Rohan Verma   | 302     | Executive Suite | 2026-12-19 | 2026-12-23 | Confirmed  |
| 10     | Aarav Sharma  | 201     | Deluxe          | 2026-12-21 | 2026-12-24 | Confirmed  |
| 11     | Karthik Rao   | 301     | Executive Suite | 2026-12-24 | 2026-12-26 | Confirmed  |
+--------+---------------+---------+-----------------+------------+------------+------------+
(7 row(s))
```

## Query 9: Rooms Priced Above Average (Subquery)

```text
+---------+--------------------+-------+-----------------+-----------+
| room_no | type_name          | floor | price_per_night | status    |
+---------+--------------------+-------+-----------------+-----------+
| 401     | Presidential Suite | 4     | 7500.00         | Available |
| 402     | Presidential Suite | 4     | 7500.00         | Available |
| 301     | Executive Suite    | 3     | 6500.00         | Available |
| 302     | Executive Suite    | 3     | 6500.00         | Available |
+---------+--------------------+-------+-----------------+-----------+
(4 row(s))
```

## Query 10: View vw_customer_bill

```text
+--------+-------------+-----------------+------------+--------------------------+---------+--------------------+------------+------------+--------------+-----------------+------------+--------------------+
| res_id | customer_id | customer_name   | phone      | email                    | room_no | type_name          | check_in   | check_out  | total_nights | price_per_night | total_bill | reservation_status |
+--------+-------------+-----------------+------------+--------------------------+---------+--------------------+------------+------------+--------------+-----------------+------------+--------------------+
| 1      | 1           | Aarav Sharma    | 9845011223 | aarav.sharma@example.com | 101     | Standard           | 2026-11-02 | 2026-11-05 | 3            | 2500.00         | 7500.00    | CheckedOut         |
| 2      | 2           | Priya Nair      | 9845022334 | priya.nair@example.com   | 201     | Deluxe             | 2026-11-10 | 2026-11-14 | 4            | 4000.00         | 16000.00   | CheckedOut         |
| 3      | 3           | Rohan Verma     | 9845033445 | rohan.verma@example.com  | 301     | Executive Suite    | 2026-11-15 | 2026-11-20 | 5            | 6500.00         | 32500.00   | CheckedOut         |
| 4      | 4           | Ananya Kulkarni | 9845044556 | ananya.k@example.com     | 401     | Presidential Suite | 2026-11-21 | 2026-11-28 | 7            | 7500.00         | 52500.00   | CheckedOut         |
| 5      | 5           | Vikram Joshi    | 9845055667 | vikram.joshi@example.com | 204     | Deluxe             | 2026-12-10 | 2026-12-12 | 2            | 4000.00         | 8000.00    | CheckedOut         |
| 6      | 1           | Aarav Sharma    | 9845011223 | aarav.sharma@example.com | 102     | Standard           | 2026-12-15 | 2026-12-18 | 3            | 2500.00         | 7500.00    | CheckedIn          |
| 7      | 2           | Priya Nair      | 9845022334 | priya.nair@example.com   | 202     | Deluxe             | 2026-12-16 | 2026-12-19 | 3            | 4000.00         | 12000.00   | CheckedIn          |
| 8      | 6           | Sneha Reddy     | 9845066778 | sneha.reddy@example.com  | 101     | Standard           | 2026-12-18 | 2026-12-21 | 3            | 2500.00         | 7500.00    | Cancelled          |
| 9      | 3           | Rohan Verma     | 9845033445 | rohan.verma@example.com  | 302     | Executive Suite    | 2026-12-19 | 2026-12-23 | 4            | 6500.00         | 26000.00   | Confirmed          |
| 10     | 1           | Aarav Sharma    | 9845011223 | aarav.sharma@example.com | 201     | Deluxe             | 2026-12-21 | 2026-12-24 | 3            | 4000.00         | 12000.00   | Confirmed          |
| 11     | 7           | Karthik Rao     | 9845077889 | karthik.rao@example.com  | 301     | Executive Suite    | 2026-12-24 | 2026-12-26 | 2            | 6500.00         | 13000.00   | Confirmed          |
+--------+-------------+-----------------+------------+--------------------------+---------+--------------------+------------+------------+--------------+-----------------+------------+--------------------+
(11 row(s))
```

## Bonus Query: Free Rooms Between CURDATE()+2 and CURDATE()+5

```text
+---------+--------------------+-------+-----------------+-----------+
| room_no | type_name          | floor | price_per_night | status    |
+---------+--------------------+-------+-----------------+-----------+
| 101     | Standard           | 1     | 2500.00         | Available |
| 102     | Standard           | 1     | 2500.00         | Available |
| 103     | Standard           | 1     | 2500.00         | Available |
| 201     | Deluxe             | 2     | 4000.00         | Available |
| 203     | Deluxe             | 2     | 4000.00         | Available |
| 204     | Deluxe             | 2     | 4000.00         | Available |
| 301     | Executive Suite    | 3     | 6500.00         | Available |
| 401     | Presidential Suite | 4     | 7500.00         | Available |
| 402     | Presidential Suite | 4     | 7500.00         | Available |
+---------+--------------------+-------+-----------------+-----------+
(9 row(s))
```

