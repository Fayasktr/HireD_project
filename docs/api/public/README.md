# Public & Unauthenticated Endpoints API

Unauthenticated and token-scoped public endpoints exposed by the HireD backend.

---

## 1. System Health

### `GET /health`
Probes API liveness and PostgreSQL database connectivity.

- **Auth:** Public
- **Response (`200 OK` / `503 Service Unavailable`):**
```json
{
  "status": "UP",
  "timestamp": "2026-12-02T11:30:00.000Z",
  "services": {
    "database": "CONNECTED"
  },
  "environment": "development",
  "uptimeSeconds": 1245
}
```

---

## 2. Public Regions

### `GET /api/v1/regions`

Lists active regions for public selectors. Optional query parameters are `page` (default 1), `limit` (default 20, maximum 100), and `search` (1 to 120 characters).

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Regions retrieved successfully.",
  "data": {
    "items": [{ "id": "550e8400-e29b-41d4-a716-446655440000", "name": "Bengaluru", "code": "BLR" }],
    "page": 1,
    "limit": 20,
    "total": 1
  },
  "meta": { "timestamp": "2026-12-03T00:00:00.000Z" }
}
```

### `GET /api/v1/regions/{id}`
Returns an active region by UUID in `data` with `id`, `name`, and `code`. An unknown or inactive region returns HTTP 404.

- **Auth:** Public
- **Path Parameters:** `id` (UUID)

---

## 3. Public Support Contact

### `GET /api/v1/support`
Returns the active platform-wide support phone/email contact details.

- **Auth:** Public

---

## 4. Public B2C Trip Tracking & Feedback

### `GET /api/v1/track/{token}`
Fetches public live tracking status for a B2C trip using its shareable tracking token.

- **Auth:** Public (capability token)
- **Path Parameters:** `token` (string)

### `POST /api/v1/track/{token}/feedback`
Submits customer rating and feedback for a B2C trip via its public tracking token.

- **Auth:** Public (capability token)
- **Path Parameters:** `token` (string)
- **Request Body:**
```json
{
  "rating": 5,
  "feedback": "Smooth and punctual delivery"
}
```

---

## 5. Customer Trip Closure OTP Link

Mounted at `/trip-otp` when both `TRIP_OTP_PUBLIC_ORIGIN` and `TRIP_OTP_LINK_SECRET` are configured.

### `GET /trip-otp`
Serves a minimal HTML page (`Cache-Control: no-store`, strict CSP) that reads the signed token from the URL fragment (`#token`) and exchanges it via `POST /trip-otp`.

- **Auth:** Public

### `POST /trip-otp`
Validates the signed trip OTP token and returns the active 6-digit closure OTP and `tripCode` for the customer to read to the driver. Rate-limited to 30 requests/minute per IP.

- **Auth:** Public (signed token)
- **Request Body (`.strict()`):**
```json
{
  "token": "signed-trip-otp-token"
}
```
- **Response (`200 OK`):**
```json
{
  "tripCode": "TRP-261202-0001",
  "otp": "482910"
}
```

An unavailable or expired link returns HTTP 404 with a JSON `message`. HTTP 429 includes a `Retry-After` header.
