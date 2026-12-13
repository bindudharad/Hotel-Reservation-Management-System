# UI/UX Human Evaluation — Hotel Reservation Management System

## 1. Visual Design & Usability
- **Layout:** Clean dark-navy sidebar (`#0f172a`) with warm amber accent (`#d97706`) and crisp `#f4f6f9` workspace; avoids clutter and excessive animations.
- **Workflows:** Receptionist workflows (register customer → find available rooms by date & room type → preview estimated bill → confirm booking → print invoice) are intuitive and well-labeled.
- **Error Recovery:** When MySQL is unavailable (`503`), the top `#alertBanner` displays a clear non-technical notice and the sidebar badge turns red (`offline`) without crashing the UI.

## 2. Responsiveness & Accessibility
- **Viewports:** Media queries handle `@media (max-width: 1024px)` (single-column grids) and `@media (max-width: 768px)` (collapsible mobile sidebar drawer via `#mobileMenuBtn`) + `@media print` for invoices.
- **Accessibility Fixes Applied (`BUG-03`):** Added `aria-label` on dynamic room status `<select>` controls and `aria-current="page"` on active navigation buttons.
- **Limitation:** Live populated browser screenshots at `1920x1080` and `390x844` are **BLOCKED** by `BUG-05` (database currently returns `503`).
