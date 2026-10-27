# B2B Company Dashboard Badge Counts API

Returns the authenticated company's dashboard summary counts. All counts are scoped to the
company identified by the access token; clients cannot query another company's data.

## Endpoint

```http
GET /api/v1/company/badge-counts
Authorization: Bearer <companyAccessToken>
```

There are no request body or query parameters.

## Count definitions

| Field | Definition |
| --- | --- |
| `fleetCount` | All of the company's non-deleted vehicles, whether currently available or unavailable. |
| `pendingRequestsCount` | Company trip requests whose order status is `RECEIVED`. |
| `activeTripsCount` | Trips linked to the company's requests whose trip status is `ASSIGNED` or `ONGOING`. |
| `totalRequestsCount` | All company trip requests except `DRAFT` records. Drafts are available only through the dedicated draft endpoints and are excluded from normal request totals. |

## Success response — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Badge counts retrieved successfully.",
  "data": {
    "fleetCount": 5,
    "pendingRequestsCount": 14,
    "activeTripsCount": 2,
    "totalRequestsCount": 28
  },
  "meta": {
    "timestamp": "2026-10-22T08:30:00.000Z"
  }
}
```

`meta.requestId` is also present when the caller sends an `X-Request-Id` header.

## Error response

| Status | Error code | When it occurs |
| --- | --- | --- |
| `401` | `UNAUTHORIZED` | The Company Access Token is missing, invalid, or expired. |

```json
{
  "success": false,
  "statusCode": 401,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid credntials.",
    "details": null
  }
}
```

---

# B2B Company Dashboard Overview API

Returns today's scheduled departures, active journeys, and the latest submitted transport requests for the company identified by the verified company access token.

## Endpoint

```http
GET /api/v1/company/dashboard/overview
Authorization: Bearer <companyAccessToken>
```

| Query parameter | Default | Maximum |
| --- | ---: | ---: |
| `scheduledLimit` | 4 | 4 |
| `activeLimit` | 2 | 2 |
| `recentRequestLimit` | 4 | 4 |

Each supplied value must be a positive integer. Invalid values return `400 VALIDATION_ERROR` in the standard error envelope.

## Sections

- `scheduledDepartures` includes the earliest `ACCEPTED` and `DRIVER_ASSIGNED` company orders scheduled within the current Asia/Kolkata calendar day. Orders without trips are retained; linked trips must still be `ASSIGNED`.
- `activeJourneys` includes company trips with status `DRIVER_REACHED_PICKUP`, `ONGOING`, or `DRIVER_REACHED_DESTINATION`, whose scheduled time is not in the future. Trips are ordered by `startedAt` descending with null timestamps last. `ISSUE_IN_BETWEEN_TRIP` is excluded because it is absent from the specification's explicit eligible-status list.
- `recentTransportRequests` includes only the latest `RECEIVED`, `ACCEPTED`, and `DRIVER_ASSIGNED` orders. Other statuses are omitted. `canCancel` is true only for `RECEIVED` orders without a linked trip assignment.
- For `DRIVER_ASSIGNED` requests, `driverName`, `driverProfileImageUrl`, and `vehicleName` are populated from the linked driver and company-owned vehicle when available; otherwise they are `null`. These fields are `null` for other request statuses.

Every count is the number of returned items. `vehicleCategory` is sourced from the stored order's `vehicleNeeded`, falling back to its actual company-owned vehicle category. No data is synthesized for missing driver, vehicle, or telemetry values.

Each item in `scheduledDepartures`, `activeJourneys`, and `recentTransportRequests` includes `amount` as a JSON number (for example, `1250.5`). It is the linked order's stored fare, including for `ACCEPTED`, `DRIVER_ASSIGNED`, and `ONGOING` journeys. If no fare has been set, `amount` is `null` rather than zero.

## Success response — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Dashboard overview retrieved successfully.",
  "data": {
    "scheduledDepartures": { "date": "2026-10-27", "count": 0, "limit": 4, "items": [] },
    "activeJourneys": { "count": 0, "limit": 2, "items": [] },
    "recentTransportRequests": { "count": 0, "limit": 4, "items": [] }
  },
  "timestamp": "2026-10-27T00:00:00.000Z"
}
```

Active journey `id` is the Trip UUID. `orderId` is also returned because `/api/v1/company/trip-requests/:id` expects the Order UUID. ETA, remaining distance, current speed, driver rating, and destination ETA are null when the application has no live source for them. The dashboard returns an already persisted trip/order OTP only for an active trip; it never creates one.

The existing schema has no pickup/drop sub-location fields or trip arrival timestamp, so `pickupSub`, `dropSub`, and `timeline.arrivedAt` are null. `timeline.assignedAt` uses the Trip record's creation timestamp.

## Error responses

| Status | Error code | When it occurs |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | A limit is not a positive integer or exceeds its maximum. |
| `401` | `UNAUTHORIZED` | The company access token is missing, invalid, or expired. |

## cURL

```bash
curl --request GET \
  --url 'https://<api-host>/api/v1/company/dashboard/overview?scheduledLimit=4&activeLimit=2&recentRequestLimit=4' \
  --header 'Authorization: Bearer <company-access-token>'
```

---

# B2B Company Dashboard Analytics API

Returns spending, scheduled bookings, completed bookings, and average completed-trip cost in Asia/Kolkata reporting buckets. All source rows are scoped through the authenticated company's Order records.

## Endpoint

```http
GET /api/v1/company/dashboard/analytics?period=month&date=2026-10-15
Authorization: Bearer <companyAccessToken>
```

| Query parameter | Required | Values | Default |
| --- | --- | --- | --- |
| `period` | Yes | `day`, `week`, `month`, `year` | — |
| `date` | No | Valid `YYYY-MM-DD` date | Current Asia/Kolkata date |

`day` returns seven calendar days ending on the anchor date. `week` returns eight Monday-to-Monday weeks including the anchor's week. `month` returns twelve calendar months ending in the anchor month. `year` returns four calendar years ending in the anchor year. Bucket ranges are half-open instants in IST; response `startDate` and `endDate` are inclusive local calendar dates.

## Response

The standard success envelope includes the response timestamp under `meta.timestamp`. `data.date` is the selected anchor date. Buckets are chronological and always include the required number of intervals, including intervals with zero activity. The JSON below shows one representative bucket; the actual response includes all seven, eight, twelve, or four buckets for the selected period.

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Dashboard analytics retrieved successfully.",
  "data": {
    "period": "month",
    "date": "2026-10-15",
    "buckets": [
      {
        "key": "2025-11",
        "label": "Nov 2025",
        "startDate": "2025-11-01",
        "endDate": "2025-11-30",
        "spending": "0.00",
        "completedTripAmount": "0.00",
        "expenses": "0.00",
        "tripsScheduled": 0,
        "tripsCompleted": 0,
        "avgCostPerTrip": "0.00"
      }
    ]
  },
  "meta": { "timestamp": "2026-10-27T00:00:00.000Z" }
}
```

`spending`, `completedTripAmount`, `expenses`, and `avgCostPerTrip` are two-decimal strings to preserve monetary precision. `completedTripAmount` is the bucket's total billable amount for completed trips and matches `spending`. `expenses` sums non-rejected `TripExpense.amount` claims for the bucket, grouped by the claim's creation time and scoped to trips belonging to the authenticated company. Metrics are aggregated in PostgreSQL using numeric arithmetic. `tripsScheduled` counts `RECEIVED`, `ACCEPTED`, `DRIVER_ASSIGNED`, `ONGOING`, and `COMPLETED` orders by `scheduledAt`. `tripsCompleted` counts each order once when its Order is `COMPLETED` or its linked Trip is `CLOSED` with `COMPLETED` outcome, excluding cancelled, rejected, failed, missed, and interrupted activity.

Spending uses the completed Trip's billable amount with the same fallback rules used by statement billing: `tripAmount`, then wallet credit plus company share, then wallet credit grossed up by the resolved driver split (company default, then 80% fallback), and finally the linked Order's recorded amount when Trip billing fields are empty. The fallback arithmetic and aggregation remain PostgreSQL `NUMERIC`. Orders without any recorded fare contribute zero spending rather than an invented amount. Statement line items are excluded because they snapshot trip amounts and could duplicate the operational source. This endpoint reports completed operational spend, not cash settlement status.

The reporting event is the Trip `completedAt` timestamp, falling back to Trip `endedAt`; for an Order marked completed without a qualifying completed Trip, it uses Order `updatedAt` because the schema has no Order `completedAt` field. The schema has a unique `Trip.orderId`, and SQL counts distinct Order IDs to avoid duplicate booking counts.

## Errors

| Status | Error code | Cause |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Missing or unsupported `period`, malformed date, or impossible calendar date. |
| `401` | `UNAUTHORIZED` | Company access token is missing, invalid, or expired. |

## cURL by period

```bash
curl --get 'https://<api-host>/api/v1/company/dashboard/analytics' --data-urlencode 'period=day' --header 'Authorization: Bearer <company-access-token>'
curl --get 'https://<api-host>/api/v1/company/dashboard/analytics' --data-urlencode 'period=week' --header 'Authorization: Bearer <company-access-token>'
curl --get 'https://<api-host>/api/v1/company/dashboard/analytics' --data-urlencode 'period=month' --data-urlencode 'date=2026-10-15' --header 'Authorization: Bearer <company-access-token>'
curl --get 'https://<api-host>/api/v1/company/dashboard/analytics' --data-urlencode 'period=year' --header 'Authorization: Bearer <company-access-token>'
```
