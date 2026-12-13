# Security Audit Report — Hotel Reservation Management System

| Check | Payload / Condition | Result | Severity / Status |
| :--- | :--- | :--- | :--- |
| **SQL Injection** | `?search=' OR '1'='1` | Safely parameterized (`LIKE ?`) | **PASS** |
| **XSS / HTML Injection** | `<script>alert(1)</script>` | Escaped via `escapeHtml()` in `frontend/js/app.js` | **PASS** |
| **Malformed JSON** | `{bad json` | Returns `400`, no stack trace exposed | **PASS** |
| **DB Credential Leakage** | `ER_ACCESS_DENIED_ERROR` | Returns `503` generic message; `.env` in `.gitignore` | **PASS** |
| **Input Length Bounds** | 150-char customer name | Failed before fix (`201`); fixed (`400`) | **RESOLVED (`BUG-01`)** |
| **CORS & HTTP Headers** | Response headers | Restricted CORS to localhost/`CORS_ORIGIN` + `nosniff`, `SAMEORIGIN`, `no-referrer` | **RESOLVED (`BUG-02`)** |
| **Admin Authentication** | No login/RBAC on `/api/*` | Expected for academic local mini project; recommended for production | **INFORMATIONAL** |
