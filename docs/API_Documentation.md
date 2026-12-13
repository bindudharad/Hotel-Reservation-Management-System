# REST API Documentation — Hotel Reservation Management System

**Base URL:** `http://localhost:3000/api`  
**Response Envelope:**
- Success: `{ "success": true, "data": ..., "message"?: "..." }`
- Error: `{ "success": false, "message": "..." }`

---

## 1. Health & Dashboard
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns service health status (`200 OK`). |
| `GET` | `/api/dashboard` | Returns room KPIs, customer/reservation counts, active revenue, recent reservations, occupancy by type, and revenue by type. |

---

## 2. Room Management
| Method | Endpoint | Query / Body | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/room-types` | — | Lists all `RoomType` records ordered by `price_per_night`. |
| `GET` | `/api/rooms` | `?type_id=&status=&search=&check_in=&check_out=` | Lists rooms. When `check_in` & `check_out` are provided, executes the Bonus date-overlap query (excludes `Maintenance` rooms and non-cancelled overlapping reservations). |
| `POST` | `/api/rooms` | `{ room_no, type_id, floor, status? }` | Creates a new room (`201 Created`, `409 Conflict` on duplicate `room_no`). |
| `PATCH` | `/api/rooms/:roomNo/status` | `{ status }` | Updates room status (`Available`, `Occupied`, `Maintenance`). |

---

## 3. Customer Management
| Method | Endpoint | Query / Body | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/customers` | `?search=` | Lists customers with reservation count; filters by name, phone, or email. |
| `GET` | `/api/customers/:id` | — | Returns customer details and full reservation history. |
| `POST` | `/api/customers` | `{ name, phone, email }` | Registers a customer (`201 Created`, `409 Conflict` on duplicate phone/email). |
| `PUT` | `/api/customers/:id` | `{ name, phone, email }` | Updates customer details (`200 OK`, `404` if not found, `409` on duplicate). |

---

## 4. Reservation Management
| Method | Endpoint | Query / Body | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reservations` | `?status=&month=current` | Lists reservations joined with customer, room, and room type + calculated bill. |
| `POST` | `/api/reservations` | `{ customer_id, room_no, check_in, check_out }` | Creates a reservation inside a MySQL transaction (`SELECT ... FOR UPDATE` on `Room`), rejecting `check_out <= check_in` (`400`), `Maintenance` rooms (`409`), and overlapping bookings (`409`). |
| `PATCH` | `/api/reservations/:id/cancel` | — | Marks a reservation as `'Cancelled'` (`200 OK`), freeing the room for those dates. |
| `GET` | `/api/reservations/:id/bill` | — | Fetches itemized billing record from `vw_customer_bill`. |

---

## 5. Billing & SQL Reports
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/billing` | Returns all rows from `vw_customer_bill`. |
| `GET` | `/api/reports` | Returns structured datasets for Queries 3, 4, 6, 7, 8, and 9. |
