# Company Password Reset: Frontend Integration Guide

This guide specifies the client-side flow for a B2B company contact who has forgotten their
password. It applies to any web frontend and uses the company-auth API; it is not compatible with
the admin-auth endpoints.

For the complete company authentication API and passkey support, see
[Company Authentication API](./company-auth.md).

## API and routes

Configure one API origin per environment. All requests below are relative to that origin.

| Frontend route | API call | Purpose |
| --- | --- | --- |
| `/forgot-password` | `POST /api/v1/company/auth/forgot-password` | Request a reset email. |
| `/reset-password?token={token}` | `POST /api/v1/company/auth/verify-reset-token` | Check the emailed link before showing the form. |
| `/reset-password` | `POST /api/v1/company/auth/reset-password` | Set the replacement password. |
| `/login` | `POST /api/v1/company/auth/login` | Sign in after a successful reset. |

The backend creates the email link as:

```text
${WEBAUTHN_ORIGIN}/reset-password?token={one-time-token}
```

Set `WEBAUTHN_ORIGIN` to the public origin of this frontend and ensure `/reset-password` is a
public client route. Do not point it at the admin panel unless that panel implements the company
auth API contract.

## 1. Request a reset link

Display an email-only form. Validate that it is non-empty and a syntactically valid email, then
normalize it with `trim().toLowerCase()` before sending:

```http
POST /api/v1/company/auth/forgot-password
Content-Type: application/json

{
  "email": "partner@example.com",
  "clientTimestamp": "2026-10-18T10:00:00.000Z"
}
```

`clientTimestamp` is optional. The endpoint is protected by a honeypot; a web UI may include one
visually hidden, non-focusable input named `_hp_company_url` and must submit it empty. It may also
omit the field entirely.

On **every successful 200 response**, show this exact neutral confirmation state:

> If an account is associated with this email, password reset instructions have been sent.

Do this for every validly-shaped email, whether or not an account exists or is active. Do not
display a different success message, attempt an account lookup, or suggest that the address is
unknown. This protects against account enumeration. A fresh request invalidates any earlier reset
link for that company.

For a validation, network, or server error, preserve the entered email and offer retry. A honeypot
trigger is intentionally returned as a generic `401` error; show a generic retry message rather
than exposing bot detection.

## 2. Handle the emailed link safely

On `/reset-password?token={token}`:

1. Read the `token` query parameter once into in-memory component state.
2. Immediately remove the query string with `history.replaceState` or the router equivalent.
3. Apply a `no-referrer` policy while this page is mounted.
4. Do not put the token in local storage, session storage, logs, analytics, error reports, or a
   route path.
5. Verify it before rendering the new-password form.

```http
POST /api/v1/company/auth/verify-reset-token
Content-Type: application/json

{ "token": "64-character-token-from-email" }
```

Both valid and invalid tokens return HTTP `200`. Use `data.valid`, not only the HTTP status:

```json
{
  "success": true,
  "data": {
    "valid": true,
    "maskedEmail": "p*****r@example.com"
  }
}
```

For `{ "data": { "valid": false } }`, a missing token, or a malformed-token validation error,
show an “invalid or expired link” state with a link back to `/forgot-password`. Do not show the
password form. A valid token is not consumed by verification, so it remains usable for the form
submission.

## 3. Set a new password

Only render this form after verification succeeds. It has `newPassword` and `confirmPassword`
fields, both using `autocomplete="new-password"`.

Enforce the backend policy in the UI:

| Rule | Requirement |
| --- | --- |
| Length | At least 10 characters |
| Character classes | At least one uppercase letter, lowercase letter, number, and special character |
| Confirmation | Must exactly equal `newPassword` |
| Reuse | Must not equal the current password; the server is authoritative for this check |

```http
POST /api/v1/company/auth/reset-password
Content-Type: application/json

{
  "token": "64-character-token-from-email",
  "newPassword": "NewSecurePassword@2026",
  "confirmPassword": "NewSecurePassword@2026",
  "clientTimestamp": "2026-10-18T10:05:00.000Z"
}
```

Disable duplicate submissions while the request is pending. For `400` or validation errors, keep
the user on the form and show the backend message; in particular, handle “New password cannot be
the same as the previous password.” For network or `5xx` errors, retain non-sensitive form context
as appropriate and let the user retry.

On success, clear the in-memory token and password fields, show the returned confirmation, and
redirect to `/login`. Do **not** auto-login: the backend consumes the one-time token, clears the
company refresh cookie, and revokes every active company refresh session.

## UI state model

```text
Forgot form
  ├─ submit → neutral “check your email” confirmation
  └─ request error → retry state

Reset-link page
  ├─ token absent/invalid/expired → invalid-link state → forgot form
  └─ token valid → new-password form
       ├─ validation/API error → remain on form
       └─ success → company login
```

## Response envelope and client types

Successful responses use this envelope:

```ts
type ApiSuccess<T> = {
  success: true;
  statusCode: number;
  message: string;
  data: T;
};

type VerifyResetTokenData = {
  valid: boolean;
  maskedEmail?: string;
};
```

Handle API errors using the HTTP status and the error message. Never expose a raw reset token in
the error UI or telemetry.

## Acceptance checklist

- [ ] Login page links to `/forgot-password`.
- [ ] Forgot-password confirmation is identical for every accepted email address.
- [ ] The reset query token is removed from the URL and retained only in memory.
- [ ] The reset page verifies `data.valid` before displaying the form.
- [ ] UI password validation matches the 10-character backend policy.
- [ ] Successful reset redirects to company login rather than creating a session.
- [ ] `WEBAUTHN_ORIGIN` resolves to the frontend that owns `/reset-password`.

