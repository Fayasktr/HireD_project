# Payment request API

Hand-off for backend: immediate payout request from the driver **Wallet** screen
(`lib/features/earnings`).

Today the wallet UI describes offline settlement. This endpoint is for when the
driver taps to **request an immediate payment rollout**. The app only needs to
tell the backend who is asking; backend owns eligibility, ledger, and payout
processing.

Base path (align with existing wallet routes under `/driver/wallet`):

```text
/api/v1
```

Auth: signed-in driver access token. Prefer resolving the driver from the
token. If the client also sends `driverId`, it must match the authenticated
driver (reject mismatches).

---

## What this endpoint does

1. Driver opens Wallet and requests an immediate payout / payment rollout.
2. App calls this endpoint with the driver identity (and optional light context).
3. Backend records the request and runs its own payout workflow.
4. App shows a success state when the call succeeds. **Response body shape is
   out of scope for this brief** — a standard success envelope is enough.

---

## Endpoint

```http
POST /api/v1/driver/wallet/payment-request
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

Suggested path next to existing wallet APIs
(`GET /driver/wallet/earnings`, `GET /driver/wallet/transactions`).

---

## Request body

```json
{
  "driverId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "driverCode": "DRV-1024"
}
```

| Field | Required | Type | Notes |
| --- | --- | --- | --- |
| `driverId` | Yes* | string | Internal driver UUID (`AuthenticatedDriver.id` / personal-info `id`). Prefer matching the token subject. |
| `driverCode` | No | string | Human-readable code shown in profile (e.g. `DRV-1024`). Useful for ops/logging. |

\*If your API style resolves the driver **only** from the Bearer token, omit
`driverId` from the body and treat an empty `{}` body (or no body) as valid.
If you keep `driverId` in the body, validate it against the token.

### Minimal body (token-only identity)

```json
{}
```

### Body with optional display context

```json
{
  "driverId": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "driverCode": "DRV-1024"
}
```

Do **not** require amount, bank details, or period filters in this request.
Bank payout account already lives under profile (`/driver/me/bank`). Wallet
totals come from existing earnings APIs.

---

## Client source of fields

| Field | App source |
| --- | --- |
| `driverId` | `AuthUserBloc` / `AuthenticatedDriver.id` |
| `driverCode` | `AuthenticatedDriver.driverCode` (optional) |

Related UI: `WalletScreen`, `WalletController`, wallet summary under
`lib/features/earnings`.

---

## Success (app expectation)

HTTP `2xx` with the usual envelope is enough for the Flutter client to show
success. Detailed `data` payload is not required for v1 of this brief.

```json
{
  "success": true,
  "message": "Payment request submitted",
  "data": null,
  "timestamp": "2026-10-23T10:00:00.000Z"
}
```
