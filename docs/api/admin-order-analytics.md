# Admin Order Analytics API

`GET /api/v1/admin/orders/analytics` returns order counts for the admin orders trends chart and KPI cards.

## Authentication

Send an admin bearer token in the `Authorization` header. The route allows `SUPER_ADMIN`, `DISPATCHER`, and the persisted `ADMIN` role (the backend's operations-admin role). Deployments that issue an `OPERATIONS_ADMIN` role are also accepted. Missing or invalid tokens receive `401`; other roles receive `403`.

## Query parameters

| Parameter | Required | Description |
| --- | --- | --- |
| `timeframe` | No | `DAY`, `WEEK`, `MONTH`, or `YEAR`; defaults to `WEEK`. |
| `startDate` | No | ISO-8601 range start override. |
| `endDate` | No | ISO-8601 range end override. |

Example:

```http
GET /api/v1/admin/orders/analytics?timeframe=WEEK
Authorization: Bearer <admin-token>
```

`startDate` and `endDate` are inclusive ISO-8601 timestamps. Either may be supplied independently; an omitted bound is derived from the selected timeframe. If both are supplied, `startDate` must not be later than `endDate`. Unknown query parameters, malformed timestamps, and unsupported timeframes receive a `400` validation response.

## Success response

The endpoint returns `200 OK` in the standard `{ "status": "success", "data": ... }` envelope:

```json
{
  "status": "success",
  "data": {
    "timeframe": "WEEK",
    "summary": {
      "totalOrders": 142,
      "pendingOrders": 18,
      "confirmedOrders": 52,
      "completedOrders": 72,
      "fulfillmentRate": 58.1,
      "trendPercentage": 14.2,
      "peakPeriod": { "label": "Thu", "count": 31 }
    },
    "points": [
      {
        "label": "Oct 25",
        "timestamp": "2026-10-25T00:00:00.000Z",
        "pending": 2,
        "confirmed": 6,
        "completed": 10,
        "total": 18
      }
    ]
  }
}
```

The `points` array contains one item per bucket, in chronological order. Empty buckets are included with zero counts. `timestamp` is the UTC bucket start.

| Field | Meaning |
| --- | --- |
| `summary.totalOrders` | Pending + confirmed + completed orders created in the selected range. |
| `summary.fulfillmentRate` | `completed / max(confirmed + completed, 1) * 100`, rounded to one decimal place. |
| `summary.trendPercentage` | `(current total - preceding total) / max(preceding total, 1) * 100`, rounded to one decimal place. The preceding range has the same duration and ends immediately before the selected range. |
| `summary.peakPeriod` | Label and total count for the highest-volume bucket. Ties use the earliest bucket. |
| `points[].total` | Sum of `pending`, `confirmed`, and `completed` for that bucket. |

## Timeframe windows and buckets

| Timeframe | Default window | Bucket granularity | Labels |
| --- | --- | --- | --- |
| `DAY` | Current Sunday–Saturday week | 1 day | `Sunday`, `Monday`, ... |
| `WEEK` | Current week and preceding 7 weeks | 1 week | Week start date, e.g. `Oct 04` |
| `MONTH` | Current month and preceding 11 months | 1 calendar month | `Jan`, `Feb`, ... |
| `YEAR` | Current year and preceding 4 years | 1 calendar year | `2022`, `2023`, ... |

When custom dates are provided, they define the inclusive query window and the timeframe still controls bucket granularity. Default windows are based on UTC calendar boundaries; the `DAY` chart includes all seven weekday labels, with future days in the current week set to zero.

## Status mapping

The backend's persisted order statuses map to analytics as follows:

- Pending: `RECEIVED`
- Confirmed: `ACCEPTED`, `DRIVER_ASSIGNED`, `ONGOING`
- Completed: `COMPLETED`

Rejected, cancelled, and draft orders are excluded. The database stores completed orders as `COMPLETED`; the `DELIVERED` and `ASSIGNED` names from some client contracts are not persisted enum values in this backend.

## Errors

| HTTP status | When |
| --- | --- |
| `400` | Invalid timeframe, UUID, timestamp, unknown query parameter, or reversed date range. |
| `401` | Bearer token is missing or invalid. |
| `403` | Authenticated role is not allowed to view admin order analytics. |
