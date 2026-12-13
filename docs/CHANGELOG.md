# Changelog — Hotel Reservation Management System

**Navigation:** [Documentation Index](README.md) | [README](../README.md)

## [1.2.0] — 2026-12-13
### Added
- Luxury hospitality SaaS UI redesign (`frontend/assets/hotel-hero.svg`, collapsible icon sidebar, dynamic welcome banner, animated KPI counters, live occupancy & revenue bar charts, 5-step reservation stepper, customer avatars, scroll-reveal).
- Complete documentation suite (`docs/README.md`, `PROJECT_OVERVIEW.md`, `SYSTEM_ARCHITECTURE.md`, `FRONTEND_DOCUMENTATION.md`, `TESTING_DOCUMENTATION.md`, `SECURITY_DOCUMENTATION.md`, `USER_GUIDE.md`, `DEVELOPER_GUIDE.md`, `FAQ.md`, `CHANGELOG.md`, `CONTRIBUTING.md`).
- Independent QA audit reports (`docs/QA_Report/*`, `Test_Execution_Summary.xlsx`, `QA_Final_Report.pdf`).

## [1.1.0] — 2026-12-13
### Added & Fixed
- Extracted `backend/src/middleware/errorHandler.js` and added `search` on `/api/rooms` + `revenue_by_type` on `/api/dashboard`.
- Fixed `BUG-01` (customer name/email `>100` char validation), `BUG-02` (CORS & HTTP security headers), `BUG-03` (ARIA accessibility labels), and `BUG-04` (voided cancelled bill display).

## [1.0.0] — 2026-12-10
### Added
- Initial 3NF MySQL 8.0 schema (`hotel_reservation_db`), seed data, all 10 queries + bonus query, Express.js API with `mysql2` TLS configuration, initial frontend dashboard, ER diagram, academic report DOCX, and unit/API tests.
