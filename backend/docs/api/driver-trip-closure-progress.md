# Driver trip closure progress

All driver routes below use `/api/v1/driver/trips` and require the assigned driver's bearer token. Successful requests return the standard `data` envelope.

## Resume an ongoing trip

`GET /api/v1/driver/trips` returns `data.trips`. Use `closureProgress.nextStep` to restore the screen for an ongoing trip. Assigned trips and the successful close response have `closureProgress: null`.

```json
{
  "expenseCount": 1,
  "zeroExpensesConfirmed": false,
  "evidenceSubmitted": true,
  "otpRequired": true,
  "emailStatus": "PENDING",
  "emailLinkExpiresAt": "2026-12-02T09:00:00.000Z",
  "nextStep": "ENTER_OTP"
}
```

| `nextStep` | Driver action |
| --- | --- |
| `EXPENSES` | Record an expense or confirm zero expenses. |
| `CLOSURE_EVIDENCE` | Verify the end selfie if needed and submit the complete evidence set. |
| `REQUEST_OTP` | Request the customer OTP email. |
| `ENTER_OTP` | Enter the receiver's code. Offer a retry for `FAILED` or `EXPIRED` email delivery. |
| `READY_TO_CLOSE` | Complete the trip without an OTP. |

| `emailStatus` | Meaning |
| --- | --- |
| `NOT_REQUESTED` | Email is available and has yet to be requested. |
| `PENDING` | Delivery is queued. |
| `SENDING` | The worker is sending the email. |
| `ACCEPTED` | The email provider accepted the request. |
| `FAILED` | Delivery failed. Retry after 60 seconds. |
| `UNCERTAIN` | The provider result is uncertain. An active delivery is reused. |
| `EXPIRED` | The link expired and can be replaced immediately. |
| `UNAVAILABLE` | The email route is unavailable. When `nextStep` is `ENTER_OTP`, enter the code from the existing recipient channel. |
| `NOT_REQUIRED` | This trip can close without an OTP once the expenses and evidence steps are complete. |

`emailLinkExpiresAt` is a UTC ISO 8601 timestamp when a link expiry is available. It is `null` for `NOT_REQUESTED`, `UNAVAILABLE`, and `NOT_REQUIRED`.

## Save progress and close

1. Keep recording expenses with `POST /:tripId/expenses`. When there are no expenses, call `PUT /:tripId/expenses/zero` with an empty body or `{}`. A recorded expense or zero-expense confirmation unlocks closure evidence. Additional expenses can still be recorded until the trip closes.
2. Upload and verify the end selfie with the existing endpoints. Send `{"selfiePath":"<object key>","deferOtpEmail":true}` to `POST /:tripId/end-selfie/verify` to opt into the staged flow before an email is sent. Skip selfie verification if `hasCloseSelfie` is already true.
3. Upload closing photos using `POST /:tripId/evidence/upload-url` and the returned upload URLs. Submit their object keys with `PUT /:tripId/closure-evidence`. The required fields are `endOdometerReading` and `endOdometerPhotoPath`. `vehiclePhotos` contains `front`, `back`, `left`, and `right` keys and is required for B2C, delivery, return, and vehicle change trips. Optional fields are `gpsDistanceKm`, `gpsSignalPoor`, `driverExplanation`, and `location` with `latitude` and `longitude`. A successful PUT saves the complete set and returns updated progress. Individual uploads before submission are outside the resume flow.
4. When `nextStep` is `REQUEST_OTP`, call `POST /:tripId/closure-otp` with an empty body or `{}`. The response contains the full progress object shown above directly in `data`. The worker sends a signed 24-hour link to the saved booking contact for B2B and the saved customer for B2C.
5. When `nextStep` is `ENTER_OTP`, call `POST /:tripId/close` with `{"otp":"482193"}`. When it is `READY_TO_CLOSE`, send an empty body. The backend uses the saved evidence to close the trip and compute the payout. The OTP email link expires when the trip closes.

For Other Works, the checklist is saved separately and validated at final close. If the response lists `error.details.missingChecklistItems`, save those answers and retry close using the same saved evidence. Use `customChecklistConfig` and `customChecklistItems` from the active trip to restore the checklist alongside `closureProgress`. See the [Other Works checklist API](other-works-option.md#42-save-a-checklist-item-during-the-trip).

For Other Works, the checklist is saved separately and validated at final close. If the response lists `error.details.missingChecklistItems`, save those answers and retry close using the same saved evidence. Use `customChecklistConfig` and `customChecklistItems` from the active trip to restore the checklist alongside `closureProgress`. See the [Other Works checklist API](other-works-option.md#42-save-a-checklist-item-during-the-trip).

An older client can continue to verify the selfie without `deferOtpEmail` and submit the full [legacy close payload](driver-trip-close-wallet-credit.md). Submitting evidence through the staged endpoint also opts in and reuses any active email previously requested by the legacy flow.

Use a disposable migrated PostgreSQL database for the route integration suite. Set `TRIP_CLOSURE_TEST_DATABASE_URL` to its URL when running `tests/integration/driver-trip-closure.routes.test.ts`.
