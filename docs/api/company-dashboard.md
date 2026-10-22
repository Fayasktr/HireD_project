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
