# Admin company details

Retrieve the overview for a single company.

```http
GET /api/v1/admin/companies/:id/details
```

## Request

| Parameter | Location | Type | Required | Description |
|---|---|---|---|---|
| `id` | Path | UUID | Yes | Company identifier returned by the company directory |

This endpoint has no request body or pagination parameters.

```bash
curl "$API_BASE_URL/api/v1/admin/companies/ee84ac23-dc7f-4707-833e-b312359ff90c/details"
```

## Success response

HTTP `200`. The company is returned under `data.company`.

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Company details retrieved successfully.",
  "data": {
    "company": {
      "id": "ee84ac23-dc7f-4707-833e-b312359ff90c",
      "companyName": "Apex Logistics Kerala",
      "contactPerson": "Fayas A.",
      "contactEmail": "fayas@apexlogistics.com",
      "contactPhone": "+919876543210",
      "address": "Infopark Phase 2, Kochi",
      "notes": null,
      "driverSplitPercent": 70,
      "companySplitPercent": 30,
      "isActive": true,
      "createdAt": "2026-10-14T10:00:00.000Z",
      "updatedAt": "2026-10-14T12:00:00.000Z",
      "billingAddress": "Infopark Phase 2, Kochi",
      "contactName": "Fayas A.",
      "contactNumber": "+919876543210",
      "payoutSplit": {
        "driverPercent": 70,
        "companyPercent": 30
      },
      "totalOrders": 12,
      "completedOrders": 8,
      "rejectedOrders": 1,
      "cancelledOrders": 2,
      "totalTripAmount": 12500,
      "averageTripAmount": 1562.5,
      "vehicles": [
        {
          "name": "Toyota Innova Crysta",
          "number": "KL-07-AB-1234"
        }
      ]
    }
  },
  "meta": {
    "timestamp": "2026-10-28T06:00:00.000Z",
    "requestId": "example-request-id"
  }
}
```

## Field definitions

| Field | Meaning |
|---|---|
| `companyName` | Registered company name |
| `billingAddress` | Stored company `address`; no separate billing address is stored |
| `contactName`, `contactNumber` | Stored contact person and phone, also exposed as `contactPerson` and `contactPhone` |
| `payoutSplit.driverPercent`, `payoutSplit.companyPercent` | Current configured split percentages, also available as `driverSplitPercent` and `companySplitPercent` |
| `totalOrders` | All orders linked by company ID, including drafts and orders in progress |
| `completedOrders` | Orders whose current status is `COMPLETED` |
| `rejectedOrders` | Orders whose current status is `REJECTED` |
| `cancelledOrders` | Orders whose current status is `CANCELLED` |
| `totalTripAmount` | Sum of recorded commercial trip amounts for trips linked through this company's orders; defaults to `0` |
| `averageTripAmount` | Average over linked trips with a non-null recorded amount, rounded to two decimals; `null` if none have an amount |
| `vehicles` | Non-deleted vehicles registered under the company; `[]` when none exist |
| `vehicles[].name` | Vehicle make and model |
| `vehicles[].number` | Vehicle registration number |

Amounts include linked trips in all statuses and use the recorded full trip amount. They do not represent the company's share after applying the payout split. Manual trips without a company-linked order are excluded. Zero amounts count toward the average; missing amounts do not.

## Errors

| HTTP status | Meaning |
|---|---|
| `400` | Invalid company UUID |
| `404` | Company does not exist |
| `500` | Unexpected server or database error |

## Related endpoints

- `GET /api/v1/admin/companies?page=1&limit=10` — paginated company profiles.
- `GET /api/v1/admin/companies/:id` — basic company profile.
