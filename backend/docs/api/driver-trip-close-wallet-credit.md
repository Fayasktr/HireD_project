# Driver trip close and wallet credit

```http
POST /api/v1/driver/trips/:tripId/close
Authorization: Bearer <DRIVER_ACCESS_TOKEN>
Content-Type: application/json
```

The authenticated driver must own the ongoing trip, have uploaded and verified an end selfie, and supply the matching six-digit drop-off OTP. At least one trip expense must be recorded before closing, unless the driver explicitly confirms there were no expenses with `confirmZeroExpenses: true`. `tripId` must be a UUID. The optional location contains numeric latitude and longitude; it may be omitted or `null`.

```json
{
  "otp": "482193",
  "location": { "latitude": 10.0067, "longitude": 76.3626 }
}
```

If there are no expenses, include the boolean confirmation:

```json
{
  "otp": "482193",
  "confirmZeroExpenses": true
}
```

`confirmZeroExpenses` is optional when an expense exists. Omitting it or sending `false` does not confirm zero expenses. Any recorded expense satisfies the requirement regardless of its review status.

A successful response uses the standard success envelope and returns the closed trip in `data`, including `walletCreditAmount`. Invalid input, a missing verified selfie, an incorrect OTP, or missing expenses without zero-expense confirmation returns 400. A trip not owned by the driver returns 404; a non-ongoing trip, a competing close, or an already processed payout returns 409.

## Automatic credit

For a trip linked to an order with a company, the backend uses the trip's stored `tripAmount` if present; otherwise it uses the order fare. It multiplies that amount by the company's current `driverSplitPercent` and rounds to two decimal places. For example, a fare of 100.01 and a 70% driver split produce a credit of 70.01.

When the calculated credit is positive, closing stores the trip amount, both company split percentages, the driver credit, the remaining company share, `payoutStatus: CREDITED`, and the credit timestamp. It posts a driver `CREDIT` / `TRIP_EARNING` ledger entry with idempotency key `earning:<tripId>:<driverId>`. The trip closure, order completion, commercial data, and ledger posting share one database transaction; an error rolls them back together. A conditional status update prevents two close requests from both claiming the trip.

If the company or amount is unavailable, or the calculated credit is not positive, the trip still closes with `payoutStatus: NONE` and no earning ledger entry. The credit remains pending for an existing earnings workflow to resolve. An existing wallet credit, payout batch, or payout status other than `NONE` causes a conflict instead of being overwritten. Closing a trip does not initiate a bank transfer; payout settlement is a separate admin workflow.
