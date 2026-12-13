# Contributing Guidelines — Hotel Reservation Management System

**Navigation:** [Documentation Index](README.md) | [Developer Guide](DEVELOPER_GUIDE.md)

## 1. Workflow
1. Inspect existing code and documentation before making changes.
2. Never commit `backend/.env`, real passwords, or `node_modules/` (already ignored in `.gitignore`).
3. Keep SQL changes backward-compatible with the 4 core tables (`RoomType`, `Room`, `Customer`, `Reservation`) and `vw_customer_bill`.

## 2. Code & Testing Standards
- **Backend:** Use `mysql2/promise` parameterized queries (`?`), validate all inputs in `validators.js` / controllers, and return consistent `{ success, data, message }` JSON envelopes.
- **Frontend:** Escape dynamic strings with `escapeHtml()`, preserve existing element IDs, and ensure responsive behavior at desktop (`1920x1080`) and mobile (`390x844`).
- **Verification:** Run `npm test` and `node --test tests/qa_audit.test.js` before finalizing any change.
