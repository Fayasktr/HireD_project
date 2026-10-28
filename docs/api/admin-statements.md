# Company monthly statements — backend API

Admin base: `/api/v1/admin/statements` (authenticated ADMIN or SUPER_ADMIN).
Company base: `/api/v1/company/statements` (authenticated company; tenant comes from the session).

## Generation and contents

The backend runs the month-end job immediately at startup and hourly afterward. It generates the **previous completed UTC calendar month** for each company. For example, November 1 generates October statements. The same company/month is never regenerated or overwritten; the database unique constraint makes retries safe across server instances. Companies without eligible trips are skipped. Individual failures are logged and retried on the next run. The server must be running for scheduled generation; startup catches up the previous month after downtime.

Generated drafts have `creatorAdminId: null`; generating a draft does not count as approval. Admins can also manually generate or retry using `POST /generate` with `{ "companyId": "<uuid>", "month": "2026-10", "notes": "optional" }`.

Statements use the existing `statements` and `statement_line_items` tables. They include all **closed, unbilled trips completed during the month**, trip codes, amounts, driver identifiers/names, payout split percentages, and driver/company shares. Trips that are ongoing or cancelled are excluded from billing. Each line also saves an `expenses` snapshot containing expense ID, type, description, submitted amount, approved amount and status. `expenseAmount` totals only APPROVED expenses using approved amount when available. `totalExpenses` aggregates that amount across the statement. Submitted and rejected expenses remain visible but are excluded from that total.

Expenses are shown separately from trip amounts and payout splits; this change does not invent a new expense reimbursement or settlement policy. Existing bank-payment settlement remains based on `totalTripAmount`.

Details include `drivers`, grouped by driver ID, with trip count, trip amount, driver share, company share, and approved expense amount. Financial figures are snapshots: later trip/expense changes do not silently alter approved statements. Historical statements have zero expense totals and empty snapshots; the migration does not invent historical expense data.

## Two distinct admin approvals

1. `POST /:id/sign-off` with optional `{ "notes": "Reviewed" }`: any admin can approve a DRAFT. Records `firstApproverAdminId` and `firstVerifiedAt`; changes status to PENDING_VERIFICATION.
2. `POST /:id/verify` with `{ "action": "APPROVE", "notes": "optional" }`: a **different** admin approves the pending statement. Records `verifierAdminId`, `secondVerifiedAt` and `publishedAt`, and atomically changes status to PUBLISHED. The company can now see it, and the existing statement email is sent. Email failure is logged and does not undo publication.
3. To reject: `POST /:id/verify` with `{ "action": "REJECT", "notes": "Required rejection reason" }`. Returns to DRAFT and clears both approval identities/timestamps. Both approvals must be completed again. The first approver cannot perform the second review, including rejection.

The creator may provide either approval, provided the two approvals come from different admins. Repeating verification or skipping states returns 409; self-verification returns 403. Concurrent updates use status and updated-at comparison to prevent stale reviews from overwriting another admin's decision.

`POST /:id/publish` remains for legacy VERIFIED statements. Newly approved statements publish automatically. Calling it for an already PUBLISHED/PAID statement returns the current statement without sending another email (`emailDispatched: false`). It cannot publish a DRAFT or PENDING_VERIFICATION statement.

## Admin queries and settlement

- `GET /`: filters `companyId`, `month` (YYYY-MM), `status`; pagination `page` (default 1), `limit` (default 20, max 100).
- `GET /:id`: statement details, trip/expense snapshots and driver totals.
- `GET /:id/line-items`: paginated trip ledger; `page` and `limit` (default 50, max 200).
- `POST /:id/settle-bank-payment`: existing payment API, accepting UTR, payment date, bank name and amount. Requires PUBLISHED and changes status to PAID.

## Company queries

- `GET /api/v1/company/statements?month=2026-10&page=1&limit=20`
- `GET /api/v1/company/statements/:id`

Only the authenticated company's PUBLISHED or PAID statements are returned. Drafts and statements awaiting approval are hidden; requesting an unpublished or another company's statement returns 404. No frontend changes are included.

## Deployment

Apply the forward migration `20261028120000_monthly_statement_approvals` with `npm run prisma:migrate:deploy`, then build and restart the backend. The migration allows a null creator for scheduled generation, adds the first-approver identity and expense snapshots/totals, and resets existing unpublished PENDING_VERIFICATION/VERIFIED statements to DRAFT because the old workflow did not record who actually signed off. Those statements require both approvals again. Previously published/paid statements are preserved.

## Endpoint reference

All requests use `Authorization: Bearer <access_token>`. POST requests use `Content-Type: application/json`; send `{}` when no notes are supplied. IDs must be UUIDs. Bodies and query objects reject unknown fields.

| Audience | Method and path | Request | Result |
| --- | --- | --- | --- |
| Admin | `POST /api/v1/admin/statements/generate` | `companyId`, `month`, optional `notes` | 201; full draft details |
| Admin | `GET /api/v1/admin/statements` | Optional filters and pagination | 200; paginated summaries |
| Admin | `GET /api/v1/admin/statements/:id` | Statement ID | 200; full details |
| Admin | `GET /api/v1/admin/statements/:id/line-items` | Statement ID, pagination | 200; paginated line items |
| Admin | `POST /api/v1/admin/statements/:id/sign-off` | Optional `notes` | 200; pending statement details |
| Admin | `POST /api/v1/admin/statements/:id/verify` | `action`, optional `notes` (required for REJECT) | 200; published or draft details |
| Admin | `POST /api/v1/admin/statements/:id/publish` | Optional `notes` | 200; publication result |
| Admin | `POST /api/v1/admin/statements/:id/settle-bank-payment` | Payment fields below | 200; paid statement details |
| Company | `GET /api/v1/company/statements` | Optional `month`, `page`, `limit` | 200; paginated full details |
| Company | `GET /api/v1/company/statements/:id` | Statement ID | 200; visible statement details |

Admin list status filters: `DRAFT`, `PENDING_VERIFICATION`, `VERIFIED`, `PUBLISHED`, `PAID`. Company visibility always uses PUBLISHED/PAID regardless of supplied status or company filters; clients should send only month and pagination.

### Generate a draft manually

```http
POST /api/v1/admin/statements/generate
Authorization: Bearer <admin_access_token>
Content-Type: application/json

{
  "companyId": "11111111-1111-4111-8111-111111111111",
  "month": "2026-10",
  "notes": "October statement"
}
```

`month` must match `YYYY-MM`, with a month from 01 to 12. Notes accept up to 2,000 characters. Generating a duplicate company/month returns 409; a company with no eligible trips returns 400. The manual endpoint accepts the requested month; only the scheduled job restricts generation to the previous completed month.

### First approval

```http
POST /api/v1/admin/statements/22222222-2222-4222-8222-222222222222/sign-off
Authorization: Bearer <admin_A_access_token>
Content-Type: application/json

{ "notes": "Trip amounts and expense receipts checked" }
```

The response contains `status: "PENDING_VERIFICATION"`, admin A's `firstApproverAdminId`, and `firstVerifiedAt`. This statement remains hidden from the company.

### Second approval and automatic publication

```http
POST /api/v1/admin/statements/22222222-2222-4222-8222-222222222222/verify
Authorization: Bearer <admin_B_access_token>
Content-Type: application/json

{ "action": "APPROVE", "notes": "Monthly totals verified" }
```

Admin B must differ from admin A. The response contains the complete statement plus `emailDispatched` and `emailRecipient`. An unsuccessful email does not hide the published statement or require approval again. No separate publish request is needed.

### Reject and restart review

```http
POST /api/v1/admin/statements/22222222-2222-4222-8222-222222222222/verify
Authorization: Bearer <admin_B_access_token>
Content-Type: application/json

{ "action": "REJECT", "notes": "Please review the toll expense receipt" }
```

Blank or missing rejection notes fail validation. The response returns DRAFT with `firstApproverAdminId`, `firstVerifiedAt`, `verifierAdminId`, and `secondVerifiedAt` cleared. Rejection changes approval state; it does not recalculate or regenerate the saved trip and expense snapshots. There is currently no draft editing or regeneration endpoint.

## Response shape and financial fields

Successful responses wrap results in `data`:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Statement details fetched successfully",
  "data": {
    "id": "22222222-2222-4222-8222-222222222222",
    "statementNumber": "STMT-202610-A1B2C3D4",
    "companyId": "11111111-1111-4111-8111-111111111111",
    "companyName": "Example Logistics",
    "month": "2026-10",
    "status": "PUBLISHED",
    "totalTripAmount": 1000,
    "totalDriverShare": 800,
    "totalCompanyShare": 200,
    "totalExpenses": 85.5,
    "tripsCount": 1,
    "creatorAdminId": null,
    "firstApproverAdminId": "33333333-3333-4333-8333-333333333333",
    "firstVerifiedAt": "2026-11-01T08:00:00.000Z",
    "verifierAdminId": "44444444-4444-4444-8444-444444444444",
    "secondVerifiedAt": "2026-11-01T09:00:00.000Z",
    "publishedAt": "2026-11-01T09:00:00.000Z",
    "drivers": [
      {
        "driverId": "55555555-5555-4555-8555-555555555555",
        "driverName": "Example Driver",
        "driverCode": "DRV-001",
        "tripsCount": 1,
        "tripAmount": 1000,
        "driverShare": 800,
        "companyShare": 200,
        "expenseAmount": 85.5
      }
    ],
    "lineItems": [
      {
        "id": "66666666-6666-4666-8666-666666666666",
        "statementId": "22222222-2222-4222-8222-222222222222",
        "tripId": "77777777-7777-4777-8777-777777777777",
        "tripCode": "TRP-001",
        "driverId": "55555555-5555-4555-8555-555555555555",
        "driverName": "Example Driver",
        "driverCode": "DRV-001",
        "tripAmount": 1000,
        "driverSplitPercent": 80,
        "companySplitPercent": 20,
        "driverShare": 800,
        "companyShare": 200,
        "expenseAmount": 85.5,
        "expenses": [
          {
            "id": "88888888-8888-4888-8888-888888888888",
            "type": "TOLL",
            "amount": "100.00",
            "approvedAmount": "85.50",
            "status": "APPROVED",
            "description": "Toll receipt"
          }
        ],
        "completedAt": "2026-10-20T14:00:00.000Z",
        "createdAt": "2026-11-01T00:05:00.000Z"
      }
    ]
  }
}
```

The example omits additional contact, email, notes, payment and statement creation/update fields. Detail responses also contain `companyContactPerson`, `companyContactEmail`, `companyContactPhone`, `notes`, `creatorAdminEmail`, `verifierAdminEmail`, `utrNumber`, `paymentDate`, `bankName`, `amountPaid`, `settledAt`, `settledByAdminId`, `settledByAdminEmail`, `createdAt`, and `updatedAt`. Payment fields remain null until settlement.

Statement and line-item totals are JSON numbers. Monetary values inside expense snapshots are decimal strings; `approvedAmount` may be null. Timestamps are ISO 8601 strings. Scheduled drafts have a null creator; first and second approver IDs are populated only by review actions. The statement creator and both approvers are separate concepts.

Shares use integer-cent rounding: driver share is rounded from the trip amount and split percentage; company share is the remainder, preserving `driverShare + companyShare = tripAmount`. Expense amounts are not added to this equation.

Paginated lists return `statements` (or `lineItems`), `total`, `page`, `limit`, and `totalPages` within `data`. `totalPages` is at least 1, including empty results. Admin statement lists return summaries without trip lines or driver grouping; company lists currently return full details.

## Record payment

```http
POST /api/v1/admin/statements/22222222-2222-4222-8222-222222222222/settle-bank-payment
Authorization: Bearer <admin_access_token>
Content-Type: application/json

{
  "utrNumber": "HDFC202611010001",
  "paymentDate": "2026-11-01T12:00:00.000Z",
  "bankName": "HDFC Bank",
  "amountPaid": 1000,
  "notes": "Payment received"
}
```

Use an actual payment date that is not in the future. UTR must be 12–22 alphanumeric characters and is normalized to uppercase. Bank name must be 2–100 characters. Amount must be positive, have at most two decimal places, and exactly match `totalTripAmount`. Notes accept up to 1,000 characters. Duplicate UTRs are rejected, including case variations. Successful settlement records its admin and timestamp and changes status to PAID; the statement remains visible to the company.

## State transitions and errors

| Action | Required state | Resulting state | Company visibility |
| --- | --- | --- | --- |
| Generate | No company/month statement exists | DRAFT | Hidden |
| First approval | DRAFT | PENDING_VERIFICATION | Hidden |
| Second approval | PENDING_VERIFICATION | PUBLISHED | Visible |
| Second reviewer rejects | PENDING_VERIFICATION | DRAFT | Hidden |
| Legacy publication | VERIFIED with two distinct recorded approvals | PUBLISHED | Visible |
| Record bank payment | PUBLISHED | PAID | Visible |

| HTTP status | Typical cause |
| --- | --- |
| 400 | Invalid payload, empty eligible trip batch, invalid payment amount/state |
| 401 | Missing or invalid authentication |
| 403 | Insufficient admin role or first approver attempts second review |
| 404 | Missing statement/company; company requests a hidden or another tenant's statement |
| 409 | Duplicate company/month, stale update, invalid approval transition, duplicate UTR |

After a 409 during review, reload the statement before choosing another action. Repeated `/verify` requests after publication return 409. Repeated `/publish` requests for an already published/paid statement return its current details without resending email.

## Operational notes

- The scheduler is an in-process hourly timer, registered by the server lifecycle. It is not an operating-system cron entry and requires a running backend process.
- Calendar boundaries are UTC, not the server's local timezone. UTC midnight is 05:30 in India. Execution occurs on the next hourly run after the UTC month changes, or at startup.
- Automatic catch-up covers only the immediately previous month. Older missed months require manual generation, one company/month at a time.
- Failed company generation does not stop processing the remaining companies. Existing statements are skipped on subsequent runs, even if late trips or expenses subsequently arrive.
- Multiple instances rely on database uniqueness for company/month generation. Each process prevents its own overlapping job runs.
- A failed publication email is not automatically retried by the monthly generation job; the statement remains available through the company API.
- Migration verification used a temporary PostgreSQL database. Applying the migration to an application environment and restarting that backend remain deployment steps.

From the backend directory:

```sh
npm run prisma:migrate:deploy
npm run build
```

Restart using the environment's existing process manager after these commands succeed. Never reset the application database to deploy this feature.
