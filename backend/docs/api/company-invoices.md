# Company invoices API

Invoices are represented as monthly statements. These endpoints return only the authenticated company's statements whose status is `PUBLISHED` or `PAID`. They do not provide a company-side download endpoint.

## Authentication

Both endpoints require a valid company access token and a valid company tenant in that token:

```http
Authorization: Bearer <company-access-token>
```

Published invoice emails use `COMPANY_STATEMENT_VIEW_URL` as the button destination. Set it to the full HTTP(S) URL of the company portal page in the backend deployment environment. If unset, the existing `https://portal.hiredlogistics.com/statements` destination is used. Changing the variable requires restarting the backend.

No request body is required for either GET request. Dates in responses are ISO 8601 strings. Monetary totals and split percentages in statement and line item fields are JSON numbers.

## List invoices

```http
GET /api/v1/company/statements?month=2026-10&page=1&limit=20
Authorization: Bearer <company-access-token>
```

| Query parameter | Type | Rules |
| --- | --- | --- |
| `month` | string | Optional; `YYYY-MM`, with month `01`–`12`. |
| `page` | integer | Optional; at least 1, default 1. |
| `limit` | integer | Optional; 1–100, default 20. |
| `companyId` | UUID | Optional and validated, but ignored for filtering; the token determines the company. |
| `status` | enum | Optional and validated, but ignored for filtering; results always include visible `PUBLISHED` and `PAID` statements. |

The accepted `status` values are `DRAFT`, `PENDING_VERIFICATION`, `VERIFIED`, `PUBLISHED`, and `PAID`. Do not use this parameter to filter the company list: even a valid value does not change the results. Unknown query parameters are rejected. Results are ordered by month descending; pagination applies to statements.

### Response: 200 OK

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Operation successful",
  "data": {
    "statements": [],
    "total": 0,
    "page": 1,
    "limit": 20,
    "totalPages": 1
  },
  "meta": { "timestamp": "2026-10-30T00:00:00.000Z" }
}
```

`statements` contains detailed statement objects described below; `total` is the number matching the company and optional month before pagination. `totalPages` is at least 1, including when no records match. `meta.requestId` is included when the request has an `x-request-id` header.

## Get one invoice

```http
GET /api/v1/company/statements/{id}
Authorization: Bearer <company-access-token>
```

`id` is a required statement UUID. A successful response uses the same envelope, with `data` set to one detailed statement object instead of the pagination object. The detail object has the same structure as an item in the list.

## Statement object

| Field | Type | Description |
| --- | --- | --- |
| `id`, `statementNumber` | string | Statement UUID and invoice number. |
| `companyId`, `companyName`, `month` | string | Company identity, name, and billing month. |
| `status` | enum | `PUBLISHED` or `PAID` for these endpoints. |
| `totalTripAmount`, `totalDriverShare`, `totalCompanyShare`, `totalExpenses` | number | Statement totals; `totalExpenses` includes approved expense amounts only. |
| `submittedExpenses` | number | Total submitted expense claims awaiting approval in the statement snapshot; excludes rejected and approved expenses. |
| `tripsCount` | number | Number of trips. |
| `companyContactPerson`, `companyContactEmail`, `companyContactPhone` | string | Company contact details; may be empty strings. |
| `creatorAdminId`, `firstApproverAdminId`, `verifierAdminId` | string or null | Admin identifiers involved in creation and approval. |
| `creatorAdminEmail` | string, if available | Creator email; may be omitted. |
| `verifierAdminEmail`, `settledByAdminEmail` | string or null | Verifier and settlement admin emails. |
| `firstVerifiedAt`, `secondVerifiedAt`, `publishedAt` | string or null | Approval and publication timestamps. |
| `utrNumber`, `bankName`, `settledByAdminId` | string or null | Recorded bank settlement information and admin. |
| `paymentDate`, `settledAt` | string or null | Payment and settlement timestamps. |
| `amountPaid` | number or null | Recorded payment amount. |
| `notes` | string or null | Statement notes. |
| `createdAt`, `updatedAt` | string | Creation and last update timestamps. |
| `drivers` | array | Per-driver summaries, described below. |
| `lineItems` | array | Itemized trips, described below. |

### Driver summary

Each object contains `driverId`, `driverName`, `driverCode` (strings), `tripsCount` (number), and `tripAmount`, `driverShare`, `companyShare`, `expenseAmount` (numbers aggregated across that driver's line items).

### Line item

Each object contains `id`, `statementId`, `tripId`, `tripCode`, `driverId`, `driverName`, `driverCode`, `completedAt`, and `createdAt` (strings); `tripAmount`, `driverSplitPercent`, `companySplitPercent`, `driverShare`, `companyShare`, and `expenseAmount` (numbers); and `expenses` (array).

Each line item also has `submittedExpenses`, the submitted claims total for that trip. Expense values and statuses reflect the snapshot taken when the statement was generated; later reviews do not change that snapshot automatically.

Each expense snapshot contains `id`, `type`, `amount`, and `status` as strings, plus `approvedAmount` and `description` as strings or null. Expense amount fields in these snapshots are decimal strings. Expense statuses can include `SUBMITTED`, `APPROVED`, and `REJECTED`; approved expenses contribute to the expense total, while other expense details can still appear.

## Status and scenarios

| Statement status | Meaning for company endpoints |
| --- | --- |
| `DRAFT` | Being prepared; not visible. |
| `PENDING_VERIFICATION` | Awaiting verification; not visible. |
| `VERIFIED` | Verified but not published; not visible. |
| `PUBLISHED` | Published and visible to its company. |
| `PAID` | Marked paid and visible to its company. |

- No matching invoices or a page beyond the available records: HTTP 200 with an empty `statements` array. `total` still reflects all matches.
- Invalid month, page, limit, status, UUID, or an unknown list query parameter: HTTP 400 with `BAD_REQUEST` and validation details.
- Missing or invalid company token: HTTP 401. A missing or malformed tenant identity also returns 401.
- A detail ID that does not exist, belongs to another company, or is not published or paid: HTTP 404 with `NOT_FOUND`.
- Unexpected server failure: HTTP 500 with `INTERNAL_SERVER_ERROR`.

Error responses have `success: false`, `statusCode`, an `error` object (`code`, `message`, and possibly `details`), `timestamp`, and `requestId` when available. Error details and messages depend on the failure.
