# Driver Details API

All endpoints are read-only and use the signed-in driver's access token. They never accept a
driver ID, so a driver cannot retrieve another driver's information.

Base URL: `/api/v1/driver`

```http
Authorization: Bearer <driverAccessToken>
```

## Personal information

```http
GET /api/v1/driver/me/personal-info
```

Returns `id`, `driverCode`, `fullName`, `email`, `phone`, account `status`, `createdAt`, and
`updatedAt`.

## Vehicle and preferred location

```http
GET /api/v1/driver/me/vehicle
```

Returns the saved `vehicleType`, `vehicleNumber`, and `vehicleModel`, plus the driver's preferred
`district`, `pincode`, and `locality`.

## All document statuses

```http
GET /api/v1/driver/me/documents
```

Always returns six checklist items: PCC, PAN, Aadhaar front/back, and driving-licence front/back.
Documents not uploaded yet are included with `status: "MISSING"`; this prevents them from being
silently absent in the client.

## A document type

```http
GET /api/v1/driver/me/documents/AADHAAR
```

Replace `AADHAAR` with `PCC`, `PAN`, or `DRIVING_LICENCE` to load that document type only. Aadhaar
and driving licence responses contain their `FRONT` and `BACK` entries.

### Document response

```json
{
  "success": true,
  "message": "Driver document retrieved",
  "data": [
    {
      "documentType": "AADHAAR",
      "side": "FRONT",
      "status": "APPROVED",
      "originalFileName": "aadhaar-front.jpg",
      "contentType": "image/jpeg",
      "sizeBytes": 123456,
      "submittedAt": "2026-10-05T10:00:00.000Z",
      "reviewedAt": "2026-10-06T10:00:00.000Z",
      "rejectionReason": null,
      "viewUrl": "https://...",
      "viewUrlExpiresAt": "2026-10-17T10:15:00.000Z"
    }
  ]
}
```

Each documents request creates fresh short-lived `viewUrl` values for every stored document,
including a `PENDING_UPLOAD` record. `viewUrl` is `null` only for a `MISSING` document slot. A
pending-upload URL can return S3's not-found response until the direct upload finishes. The API
never returns S3 object keys. Invalid/missing tokens return `401`; unsupported document types
return `422`.
