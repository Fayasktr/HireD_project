# Driver Wallet API

This API provides the signed-in driver's earnings summary and credit history. It is read-only:
wallet credits are recorded on closed trips in `trips.wallet_credit_amount`; there is no separate
wallet table or client-side credit operation.

Base URL:

```text
/api/v1/driver/wallet
```

## Authentication and ownership

Both endpoints require a driver access token:

```http
Authorization: Bearer <accessToken>
```

The server derives the driver ID from that verified token. Do not send a driver ID in the path,
query string, or body; a driver can only access their own credits.

## Date window

Both endpoints require `from` and `to` query parameters. They must be valid ISO-8601 UTC
timestamps ending in `Z`. `from` is inclusive and `to` is exclusive; `from` must be before `to`.

For example, the October 2026 window in IST is:

```text
?from=2026-09-30T18:30:00Z&to=2026-10-31T18:30:00Z
```

Invalid, missing, non-UTC, or reversed ranges return HTTP `400` with `"Invalid date range"`.

## Get earnings summary

```http
GET /api/v1/driver/wallet/earnings?from={from}&to={to}
Authorization: Bearer <accessToken>
```

`totalEarned` is the driver's lifetime total. `monthEarnings` includes only credits in the supplied
window. `lastCreditedAt` is the most recent lifetime credit, or `null` when no credit exists.

### Success response

```json
{
  "success": true,
  "message": "Wallet earnings loaded",
  "data": {
    "totalEarned": 48750,
    "monthEarnings": 4105,
    "lastCreditedAt": "2026-10-13T05:56:00.000Z"
  }
}
```

## Get wallet transactions

```http
GET /api/v1/driver/wallet/transactions?from={from}&to={to}
Authorization: Bearer <accessToken>
```

The transaction list includes closed trips with a positive wallet credit in the supplied window,
newest first. `balanceAfter` is the lifetime running balance immediately after that trip's credit.

### Success response

```json
{
  "success": true,
  "message": "Wallet transactions loaded",
  "totalEarned": 48750,
  "monthEarnings": 4105,
  "lastCreditedAt": "2026-10-13T05:56:00.000Z",
  "data": {
    "transactions": [
      {
        "tripCode": "BHARATH-TRIP-003",
        "route": "Vyttila Hub → Kochi Port",
        "creditedAt": "2026-10-13T05:56:00.000Z",
        "amount": 855,
        "balanceAfter": 48750
      }
    ]
  }
}
```

Amounts are JSON numbers in whole INR rupees. Timestamps are ISO-8601 UTC strings. An eligible
driver with no credits receives a successful response with zero totals, `lastCreditedAt: null`, and
an empty transactions array.

## Errors

| Status | Meaning |
| --- | --- |
| `400` | `from` or `to` is missing, not a UTC ISO timestamp, or `from >= to`. |
| `401` | The driver access token is missing, expired, blank, or invalid. |
| `403` | The authenticated driver is not allowed to access the resource. |

