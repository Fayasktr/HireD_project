# B2B Company Vehicles API

The Company Vehicles API lets an authenticated B2B company register a vehicle in its fleet.
Each vehicle is linked to the company represented by the access token; the client cannot supply
or override a company ID.

## Base URL

```text
/api/v1/company/vehicles
```

## Authentication

Send a Company Access Token obtained from [Company Authentication](./company-auth.md):

```http
Authorization: Bearer <companyAccessToken>
```

## Add vehicle

```http
POST /api/v1/company/vehicles
Authorization: Bearer <companyAccessToken>
Content-Type: application/json
```

### Request body

| Field | Type | Required | Accepted values / constraints |
| --- | --- | --- | --- |
| `makeAndModel` | string | Yes | Trimmed, 2–150 characters |
| `registrationNumber` | string | Yes | Indian plate format: `SS-NN-AAA-NNNN`; normalized to uppercase. Example: `KL-32-AB-1234` |
| `transmission` | string | Yes | `automatic`, `manual` |
| `fuelType` | string | Yes | `diesel`, `petrol`, `electric`, `cng` |
| `vehicleType` | string | Yes | `sedan`, `suv`, `luxury`, `hatchback`, `van` |
| `isAvailable` | boolean | Yes | `true` when the vehicle is currently available for service; otherwise `false` |

The request body is strict: unrecognized fields are rejected.

### Example request

```json
{
  "makeAndModel": "Toyota Innova Crysta / Fortuner",
  "registrationNumber": "KL-32-AB-1234",
  "transmission": "automatic",
  "fuelType": "diesel",
  "vehicleType": "suv",
  "isAvailable": true
}
```

### Success response — `201 Created`

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Vehicle added successfully.",
  "data": {
    "vehicle": {
      "id": "7b0a70f4-5fc7-4581-8071-897db674d812",
      "companyId": "c0000000-0000-0000-0000-000000000001",
      "makeAndModel": "Toyota Innova Crysta / Fortuner",
      "registrationNumber": "KL-32-AB-1234",
      "transmission": "automatic",
      "fuelType": "diesel",
      "vehicleType": "suv",
      "isAvailable": true,
      "createdAt": "2026-10-20T14:26:57.000Z",
      "updatedAt": "2026-10-20T14:26:57.000Z"
    }
  }
}
```

## Error responses

| Status | Error code | When it occurs |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | A required field is missing, an enum value or `isAvailable` boolean is invalid, the plate format is invalid, or an extra field is sent. |
| `401` | `UNAUTHORIZED` | The Company Access Token is absent, invalid, or expired. |
| `409` | `CONFLICT` | The registration number is already registered. Registration numbers are unique across the platform. |

Example validation error:

```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request payload validation failed.",
    "details": [
      {
        "field": "transmission",
        "message": "Invalid enum value. Expected 'automatic' | 'manual', received 'cvt'"
      }
    ]
  }
}
```
