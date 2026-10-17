# Driver Details API

Returns the authenticated driver's profile information, saved preferred location, vehicle details,
and uploaded onboarding documents. This API is read-only: it does not update personal, vehicle,
location, or document data.

Base URL:

```text
/api/v1/driver
```

## Get my details

```http
GET /api/v1/driver/me
Authorization: Bearer <driverAccessToken>
```

An active driver access token is required. The endpoint always uses the driver ID in that token;
it accepts no driver ID parameter and cannot return another driver's data.

### Success response — HTTP `200`

```json
{
  "success": true,
  "message": "Driver details retrieved",
  "data": {
    "personal": {
      "id": "driver-123",
      "driverCode": "DRV-1001",
      "fullName": "Driver Name",
      "email": "driver@example.com",
      "phone": "+919876543210",
      "status": "ACTIVE",
      "createdAt": "2026-10-01T10:00:00.000Z",
      "updatedAt": "2026-10-10T10:00:00.000Z"
    },
    "location": { "district": "Ernakulam", "pincode": "682030", "locality": "Kakkanad" },
    "vehicle": { "vehicleType": "SUV_XL", "vehicleNumber": "KL-07-AB-1234", "vehicleModel": "Toyota Innova Crysta" },
    "documents": [
      {
        "documentType": "PAN",
        "side": "SINGLE",
        "status": "APPROVED",
        "originalFileName": "pan.pdf",
        "contentType": "application/pdf",
        "sizeBytes": 123456,
        "submittedAt": "2026-10-05T10:00:00.000Z",
        "reviewedAt": "2026-10-06T10:00:00.000Z",
        "rejectionReason": null,
        "viewUrl": "https://...",
        "viewUrlExpiresAt": "2026-10-17T10:15:00.000Z"
      }
    ]
  }
}
```

`viewUrl` is a short-lived S3 URL generated only for documents that have been uploaded or
reviewed. It is `null` while a document upload is pending. The response never exposes S3 object
keys. Request this endpoint again to obtain a fresh URL after `viewUrlExpiresAt`.

Invalid or missing access tokens return HTTP `401`. If the token identifies a deleted driver,
the endpoint returns HTTP `404`.
