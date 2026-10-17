# Driver Trip History API

Read-only terminal-trip history for the authenticated driver. This API is intentionally separate
from Trip Management: assigned and ongoing trips remain on the active-trips endpoints.

Base URL:

```text
/api/v1/drivers/me/trips
```

The Flutter app concatenates `API_BASE_URL` (includes `/api/v1`) with:

- `GET /drivers/me/trips/history`
- `GET /drivers/me/trips/{tripId}/history-details`

## Authentication

Both endpoints require a driver access token:

```http
Authorization: Bearer <accessToken>
```

The driver is determined exclusively from the verified token. The API does not accept a driver ID
from the client.

## Terminal trips

Only terminal trips with a persisted `ended_at` timestamp can appear in History. Supported outcome
values are `completed`, `closed_by_admin`, `released`, `missed`, and `cancelled`.

The current driver close flow persists `completed`, `closed_by=driver`, and `ended_at`
atomically. Admin workflows must persist the corresponding terminal outcome before a trip becomes
visible here.

History responses deliberately omit customer phone numbers, selfies, and location-audit payloads.

## List history

```http
GET /api/v1/drivers/me/trips/history?filter=all&from=2026-10-01&to=2026-10-31&limit=20
Authorization: Bearer <accessToken>
```

Query parameters:

| Parameter | Required | Description |
| --- | --- | --- |
| `filter` | No | `all` (default), `completed`, or `issues`. |
| `from` | No | Inclusive UTC calendar date in `YYYY-MM-DD`. |
| `to` | No | Inclusive UTC calendar date in `YYYY-MM-DD`. |
| `cursor` | No | Opaque UUID returned as `next_cursor` by the previous page. |
| `limit` | No | Page size from 1 to 100; defaults to 20. |

`issues` includes trips with a resolved issue, plus trips whose outcome is `closed_by_admin`,
`missed`, or `cancelled`. Results are ordered by `ended_at` descending and then ID descending.

### Success response

HTTP `200`:

```json
{
  "items": [
    {
      "id": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
      "trip_code": "HD-1024",
      "outcome": "completed",
      "scheduled_at": "2026-10-03T05:00:00.000Z",
      "ended_at": "2026-10-03T05:56:00.000Z",
      "pickup": "Marine Drive, Ernakulam",
      "destination": "Infopark, Kakkanad",
      "company_name": "Sharma Travels",
      "distance_km": 14,
      "payout": {
        "amount": 855,
        "status": "credited",
        "credited_at": "2026-10-03T05:56:00.000Z"
      },
      "issue": null
    }
  ],
  "next_cursor": null
}
```

`next_cursor` is `null` when there are no additional results. Pass a non-null value unchanged as
the next request's `cursor`.

## Get history details

```http
GET /api/v1/drivers/me/trips/{tripId}/history-details
Authorization: Bearer <accessToken>
```

`tripId` must be a terminal trip UUID owned by the authenticated driver. Assigned, ongoing, and
other drivers' trips return `404`.

### Success response

HTTP `200`:

```json
{
  "id": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
  "trip_code": "HD-1024",
  "outcome": "completed",
  "scheduled_at": "2026-10-03T05:00:00.000Z",
  "started_at": "2026-10-03T05:20:00.000Z",
  "ended_at": "2026-10-03T05:56:00.000Z",
  "closed_by": "driver",
  "pickup": "Marine Drive, Ernakulam",
  "destination": "Infopark, Kakkanad",
  "company_name": "Sharma Travels",
  "distance_km": 14,
  "expenses": [],
  "total_expenses": 0,
  "fare": null,
  "driver_rate_percent": null,
  "payout": {
    "amount": 855,
    "status": "credited",
    "credited_at": "2026-10-03T05:56:00.000Z"
  },
  "issue": null,
  "closure_note": null
}
```

When present, an expense has `id`, `type`, `amount`, `description`, and `receipt_url`. Receipt
URLs are currently returned as `null`; private storage keys are never exposed by this endpoint.

`issue` is returned only for a resolved issue and contains `type`, `status`, `admin_note`,
`reason`, `message`, `admin_response`, `sent_at`, and `reviewed_at`. If an issue is present,
`closure_note` is `null`; otherwise a terminal admin note may be provided as `{ "text", "at" }`.

## Errors

| Status | Meaning |
| --- | --- |
| `400` | Invalid date range, filter, cursor, or limit. |
| `401` | Missing or expired driver access token. |
| `404` | The trip is not terminal, is not owned by this driver, or does not exist. |
| `500` | Unexpected server error. |

App mapping:

| Condition | Client behaviour |
| --- | --- |
| No connectivity / timeout / socket failure | `NetworkFailure` → list/details offline UI + retry |
| `401` | `UnauthorizedFailure` (refresh client may retry once first) |
| `404` (details) | `NotFoundFailure` → not-found screen |
| `400` / `5xx` / bad JSON | `ServerFailure` → generic error + retry |
| Cursor pagination failure | List stays loaded; footer shows Retry |

## Explicitly out of scope

Real-time history updates, event names, and WebSocket subscriptions are not implemented by this
API.

## App notes

- List uses cursor pagination (`limit=20`) and loads the next page when the scroll position is near
  the end of the list.
- Period chips map to `from` / `to` (`YYYY-MM-DD`); All time omits both.
- Fare and driver rate may be present in details JSON but are not shown in the driver UI.
- Set `HistoryInjector.useFakeRepository = true` only for offline mock-server development.
