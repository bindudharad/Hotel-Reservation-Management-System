# Frontend Documentation — Hotel Reservation Management System

**Navigation:** [Documentation Index](README.md) | [User Guide](USER_GUIDE.md)

## 1. Page Structure (`frontend/index.html`)
The UI uses a responsive app-shell with a collapsible dark-navy sidebar (`#sidebar`), sticky glassmorphism topbar (`.topbar`), loading bar (`#loadingBar`), alert banner (`#alertBanner`), 6 `<section class="page-section">` views, a reusable modal (`#modalOverlay`), and toast notifications (`#toastContainer`).

## 2. Navigation
- Sidebar buttons (`[data-section]`) call `switchSection(section)` in `frontend/js/app.js`, toggling `.active` and `aria-current="page"` without full-page reloads.
- Desktop collapse is handled by `#sidebarCollapseBtn`; mobile drawer toggle is handled by `#mobileMenuBtn`.

## 3. Modules
1. **Dashboard (`#section-dashboard`):** Dynamic greeting (`initWelcomeBanner()`), 7 animated KPI counters (`animateCounter()`), live Occupancy & Revenue bar charts (`renderDashboardCharts()`), Recent Reservations, Occupancy by Type, and Revenue Breakdown tables.
2. **Room Management (`#section-rooms`):** Add room form (`#addRoomForm`), room search (`#roomSearchInput`), type/status filters (`#roomFilterType`, `#roomFilterStatus`), date-range availability checker (`#checkRoomAvailBtn`), and inline status `<select>` updates.
3. **Customer Management (`#section-customers`):** Register/Edit form (`#customerForm`), live search (`#customerSearchInput`), initials avatars, and booking history modal.
4. **Reservations (`#section-reservations`):** 5-step progress stepper (`#reservationStepper`), customer & room-type selectors, date pickers, free-room lookup (`#findFreeRoomsBtn`), live bill estimate (`#resEstimateBox`), booking confirmation, status/current-month filters, and cancellation with `window.confirm()`.
5. **Billing (`#section-billing`):** `vw_customer_bill` ledger, search filter (`#billingSearchInput`), `(Void)` strikethrough display for cancelled bookings, and printable invoice modal (`window.print()`).
6. **SQL Reports (`#section-reports`):** Live tables for Queries 3, 4, 6, 7, 8, and 9 from `/api/reports`.

## 4. Backend Communication (`frontend/js/api.js`)
`window.HotelAPI` wraps `fetch('/api/...')` with `Content-Type: application/json`, parsing `{ success, data, message }` and throwing user-friendly errors on HTTP `>= 400`.
