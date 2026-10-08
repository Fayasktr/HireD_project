# Driver Auth API

Base URL:

```text
/api/v1/driver-auth
```

OTP is handled by Twilio Verify. The API does not generate or store OTP codes.

## Send phone OTP

```http
POST /api/v1/driver-auth/send-otp
Content-Type: application/json
```

### Request

```json
{
  "phone": "+919999999999"
}
```

The phone number must use international format, including the country code.

### Success response

```json
{
  "success": true,
  "message": "OTP sent",
  "data": null,
  "timestamp": "2026-10-08T00:00:00.000Z"
}
```

## Register driver

Call this endpoint after the driver receives the SMS and enters the OTP.

```http
POST /api/v1/driver-auth/register
Content-Type: application/json
```

### Request

```json
{
  "name": "Driver Name",
  "email": "driver@example.com",
  "phone": "+919999999999",
  "password": "password123",
  "otp": "123456"
}
```

### Success response

```json
{
  "success": true,
  "data": {
    "driverId": "driver-id",
    "status": "PENDING",
    "nextStep": "UPLOAD_DOCUMENTS"
  },
  "message": "Driver registration submitted",
  "timestamp": "2026-10-08T00:00:00.000Z"
}
```

### Validation errors

Invalid input returns HTTP `422`.

Examples:

- `name` is required.
- `email` must be a valid email address.
- `phone` is required.
- `password` must contain at least 8 characters.
- `otp` must contain exactly 6 digits.

### Duplicate driver

If the email or phone already exists, the API returns HTTP `409`:

```json
{
  "success": false,
  "error": "ConflictError",
  "message": "A driver with this email or phone already exists"
}
```

### Invalid or expired OTP

If Twilio rejects the OTP, the API returns HTTP `409`:

```json
{
  "success": false,
  "error": "ConflictError",
  "message": "Invalid or expired phone OTP"
}
```

## Backend configuration

The backend requires these environment variables:

```env
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_VERIFY_SERVICE_SID=VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

The Twilio Auth Token must remain on the backend and must not be sent to Flutter or a web client.
