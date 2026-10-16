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

## Current-month calculation

The client does not send a date range. The server calculates the current calendar month in Indian
Standard Time (`Asia/Kolkata`) and uses it for monthly earnings and transactions. For example,
October begins at `2026-09-30T18:30:00.000Z` and ends at `2026-10-31T18:30:00.000Z`.

## Get earnings summary

```http
GET /api/v1/driver/wallet/earnings
Authorization: Bearer <accessToken>
```

`totalEarned` is the driver's lifetime total. `monthEarnings` includes only credits in the current
IST calendar month. `lastCreditedAt` is the most recent lifetime credit, or `null` when no credit exists.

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
GET /api/v1/driver/wallet/transactions
Authorization: Bearer <accessToken>
```

The transaction list includes closed trips with a positive wallet credit in the current IST month,
newest first. `balanceAfter` is the lifetime running balance immediately after that trip's credit.

## Filter transactions by date

For a custom transaction date range, use the separate endpoint below. It does not change the
current-month earnings endpoint.

```http
GET /api/v1/driver/wallet/transactions/range?from={from}&to={to}
Authorization: Bearer <accessToken>
```

`from` and `to` must be ISO-8601 UTC timestamps ending in `Z`. `from` is inclusive, `to` is
exclusive, and `from` must be before `to`. This response has the same shape as the regular
transactions endpoint, but its transaction list and `monthEarnings` reflect the selected range.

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
| `400` | The transaction-range request has missing, invalid, or reversed `from` / `to` values. |
| `401` | The driver access token is missing, expired, blank, or invalid. |
| `403` | The authenticated driver is not allowed to access the resource. |
