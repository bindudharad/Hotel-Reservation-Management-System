# Project Overview — Hotel Reservation Management System

**Navigation:** [Documentation Index](README.md) | [README](../README.md)

## 1. Introduction
The **Hotel Reservation Management System** (**GrandStay Hospitality Suite**) is an academic full-stack SQL mini project developed for HCL SQL Training at **Siddaganga Institute of Technology** (AI & DS – B1, Team 3). It models real-world hotel operations using a normalized **MySQL 8.0** database, an **Express.js** REST API, and a responsive **HTML5/CSS3/JavaScript** dashboard.

## 2. Problem Statement
Paper-based hotel booking registers suffer from:
- Double bookings when two guests are assigned the same room for overlapping dates.
- Inability to quickly query free rooms between a check-in and check-out date.
- Duplicate or inconsistent customer records.
- Manual arithmetic errors when calculating multi-night stay bills.

## 3. Objectives
1. Design a 3NF MySQL 8.0 schema (`RoomType`, `Room`, `Customer`, `Reservation`) with strict constraints (`PK`, `FK`, `UNIQUE`, `CHECK (check_out > check_in)`).
2. Implement transactional double-booking prevention using `SELECT ... FOR UPDATE` and date-overlap logic.
3. Automate stay billing (`DATEDIFF(check_out, check_in) * price_per_night`) via `vw_customer_bill`.
4. Implement and document all 10 compulsory SQL queries and the bonus availability query.
5. Deliver a responsive 6-module web dashboard connected to the live database.

## 4. Scope
- **In Scope:** Room type pricing, room inventory & status management, customer registration/search/history, conflict-free reservations & cancellations, itemized billing & printing, and live SQL analytical reports.
- **Out of Scope:** Online payment gateway processing and multi-user staff authentication/RBAC.

## 5. Existing vs. Proposed System
| Aspect | Existing Manual System | Proposed SQL System |
| :--- | :--- | :--- |
| **Double Booking** | Frequent on overlapping dates | Prevented via MySQL transaction + `FOR UPDATE` + overlap SQL |
| **Availability Lookup** | Linear manual register scan | Instant Bonus Query filtering (`check_in < @out AND check_out > @in`) |
| **Billing** | Manual calculator errors | Deterministic `DATEDIFF()` & `vw_customer_bill` view |
| **Analytics** | Manual tallying | Live SQL `GROUP BY`, `HAVING`, `LEFT JOIN`, and subqueries |

## 6. Benefits
Eliminates booking conflicts, enforces data integrity at both database and API tiers, reduces front-desk lookup time, and provides instant printable invoices.
