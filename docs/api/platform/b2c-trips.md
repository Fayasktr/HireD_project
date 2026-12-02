# Platform Staff — B2C Trips & Packages API

Manages direct-to-consumer (B2C) hourly/distance packages, B2C trip bookings, customer OTP links, and B2C invoices.

- **Base Paths:** `/api/v1/staff/b2c` (and alias `/api/v1/admin/b2c`)
- **Public Tracking:** See [`../public/README.md`](../public/README.md) for `/api/v1/track/{token}` and `/api/v1/track/{token}/feedback`.

---

## B2C Packages

### `GET /api/v1/staff/b2c/packages`
Lists B2C service packages.
- **Auth:** Staff JWT (`TRIP_LOGS_READ`: `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `ACCOUNTS`, `LEAD_HEAD`)

### `POST /api/v1/staff/b2c/packages`
Creates a new B2C package.
- **Auth:** Staff JWT (`FINANCE_WRITE`: `SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`)

### `PUT /api/v1/staff/b2c/packages/{id}`
Updates an existing B2C package (`id` = package UUID).
- **Auth:** Staff JWT (`FINANCE_WRITE`: `SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`)

---

## B2C Trips

### `GET /api/v1/staff/b2c/trips`
Lists B2C trips with filtering and pagination.
- **Auth:** Staff JWT (`TRIP_LOGS_READ`)

### `POST /api/v1/staff/b2c/trips`
Creates a new B2C trip booking.
- **Auth:** Staff JWT (`ADMIN_LEVEL`: `SUPER_ADMIN`, `ADMIN`)

### `GET /api/v1/staff/b2c/trips/{tripId}/otp-link`
Generates or retrieves the customer closure OTP link for a B2C trip.
- **Auth:** Staff JWT (`ADMIN_LEVEL`: `SUPER_ADMIN`, `ADMIN`)

### `POST /api/v1/staff/b2c/trips/{tripId}/invoice`
Generates an invoice for a completed B2C trip.
- **Auth:** Staff JWT (`FINANCE_WRITE`: `SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`)
