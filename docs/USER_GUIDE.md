# User Guide — Hotel Reservation Management System

**Navigation:** [Documentation Index](README.md) | [FAQ](FAQ.md)

## 1. Starting the Application
1. Ensure MySQL 8.0 (`MySQL80`) is running and `backend/.env` has your `MYSQL_PASSWORD`.
2. Run `npm start` from `c:\Projects\Hotel Reservation Management System`.
3. Open **http://localhost:3000** in your browser.

## 2. Navigating the Dashboard
Use the left sidebar to switch between **Dashboard**, **Room Management**, **Customer Management**, **Reservations**, **Billing**, and **SQL Reports**. On mobile screens, tap the `☰` button in the top-left corner.

## 3. Managing Rooms
- **Add a Room:** Fill in Room Number, Room Type, Floor, and Initial Status on the left form and click **Add Room**.
- **Check Date Availability:** Enter Check-in and Check-out dates in the Room Inventory header and click **Check Free**.
- **Update Status:** Use the dropdown in the **Update Status** column (`Available`, `Occupied`, `Maintenance`).

## 4. Managing Customers
- **Register:** Enter Full Name, Phone (7–15 digits), and Email, then click **Register Customer**.
- **Edit / View History:** Click **Edit** to update contact details or **History** to inspect past and upcoming stays.

## 5. Creating & Cancelling Reservations
1. Select **Customer** (and optional **Room Type**).
2. Choose **Check-In** and **Check-Out** dates (`Check-Out` must be after `Check-In`).
3. Click **Find Available Rooms for Dates**, pick a room, review the estimated bill, and click **Confirm Booking**.
4. To cancel, click **Cancel** in Reservation History and confirm the prompt.

## 6. Billing & Reports
- Open **Billing** to search bills, inspect voided cancelled reservations, click **View** for an itemized invoice, and click **Print Invoice**.
- Open **SQL Reports** to view live analytics directly from MySQL.
