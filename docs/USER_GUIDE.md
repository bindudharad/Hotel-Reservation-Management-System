# User Guide — Hotel Reservation Management System

**Navigation:** [Documentation Index](README.md) | [FAQ](FAQ.md)

## 1. Starting the Application
1. Ensure **MySQL 8.4** is running on port **`3307`** and **MongoDB Server** is running on port **`27017`**.
2. Configure `backend/.env` from `backend/.env.example`.
3. On an existing populated database, apply the safe authentication migration and demo accounts:
   `npm run db:seed-auth` (only run `npm run db:setup` on a brand-new empty database).
4. Start the server: `npm start` from `c:\Projects\Hotel Reservation Management System`.
5. Open **http://localhost:3000** in your browser.

## 2. Public Homepage & Signing In
- **Homepage (`index.html`):** View live room category rates fetched directly from MySQL and click **Guest Sign In** (`login.html`) or **Open Workspace**.
- **Customer Login / Registration (`login.html`):** Sign in as a guest (or create a new persistent MySQL-backed guest account on the **Create Account** tab) to enter **Customer Portal (`customer.html`)**.
- **Owner Login (`login.html?role=owner`):** Sign in with an `OWNER` account to enter **Owner Portal (`owner.html`)**.
- *Note:* Demo credential autofill works only locally when `DEMO_LOGIN_AUTOFILL=true` and `NODE_ENV` is not `production`.

## 3. Customer Portal (`customer.html`)
- **Personal Dashboard:** Track your bookings, active/completed stays, and total stay value.
- **Explore Rooms & Book a Room:** Check live room availability by dates, review estimated stay total, and confirm your booking.
- **My Reservations & My Invoices:** View your bookings, cancel `Confirmed` stays, and view/print itemized stay invoices.
- **Service Requests:** Submit housekeeping, room service, maintenance, concierge, laundry, or IT requests linked to your own reservations (stored in MongoDB).
- **My Profile:** Update your guest name and phone number.

## 4. Owner Portal (`owner.html`)
- **Dashboard & SQL Reports:** Inspect property KPIs, occupancy/revenue charts, and live results from compulsory SQL analytical queries.
- **Room Management:** Add rooms, filter by type/status/date availability, and update room status (system prevents manually marking rooms `Occupied` without an active `CheckedIn` reservation).
- **Customer Management & Billing:** Register/edit guests, inspect booking histories, view `vw_customer_bill` ledger, and print invoices.
- **Reservation Lifecycle:** Confirm bookings, **Check In** (`Confirmed → CheckedIn`, marks room `Occupied`), **Check Out** (`CheckedIn → CheckedOut`, releases room to `Available`), or **Cancel** `Confirmed` bookings.
- **Service Requests & Database Operations:** Update/delete guest MongoDB service requests and run all 10 MySQL & 8 MongoDB predefined DBMS demonstrations safely.
