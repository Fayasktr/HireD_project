# Driver Availability API

Base URL: `/api/v1/driver`

All endpoints require `Authorization: Bearer <driver access token>`. The driver is resolved from
the token; the client must not send a `driverId` for writes. Dates are calendar days in strict
`yyyy-MM-dd` format.

## Get availability

```http
GET /api/v1/driver/availability
```

The response data contains the driver's code, unavailable dates, and dates with assigned trips:

```json
{
  "driverId": "DRV-001",
  "unavailableDates": ["2026-10-14", "2026-10-15"],
  "tripAssignedDates": ["2026-10-03"]
}
```

## Replace unavailable dates

```http
PUT /api/v1/driver/availability
Content-Type: application/json
```

```json
{ "unavailableDates": ["2026-10-14", "2026-10-15"] }
```

The body replaces the complete set. Send an empty array to clear it. Today, past dates, and dates
with assigned trips are rejected with `400`.

## Remove one date

```http
DELETE /api/v1/driver/availability/2026-10-14
```

The response uses the same shape as GET. Invalid dates and business-rule violations use the
backend's standard `400` error envelope; missing or expired tokens return `401`.
