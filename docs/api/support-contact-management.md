# Support Contact Management — Admin Portal Guide

This guide explains how the admin portal reads and updates the support contacts used by the driver
app. The portal communicates with the backend API. It does not read or write the backend JSON file
directly.

## API and permissions

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/admin/support-contact` | Load current values into the form |
| `PUT` | `/api/v1/admin/support-contact` | Replace all support contact values |
| `GET` | `/api/v1/driver/me/support` | Driver app reads the current values |

Admin requests require `Authorization: Bearer <adminAccessToken>`. Only `ADMIN` and `SUPER_ADMIN`
roles may read or update contacts. The driver support endpoint is public and does not require a token.

The admin endpoints use the standard response envelope. On success, the contact values are in
`data`:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Support contacts retrieved",
  "data": {
    "phone": "+919847012345",
    "whatsapp": "+919847012345",
    "email": "support@hired.example"
  },
  "meta": { "timestamp": "2026-10-23T10:00:00.000Z" }
}
```

## Form behavior

1. When the support settings page opens, call `GET /api/v1/admin/support-contact` and populate the
   phone, WhatsApp, and email fields from `response.data`.
2. Let the admin edit the values.
3. On save, send all three values in a `PUT` request. The update replaces the complete settings
   object; partial updates are not supported.
4. Show a success message after a successful response. Keep the entered values and show an error if
   the request fails.

Example browser request:

```ts
type SupportContact = {
  phone: string;
  whatsapp: string;
  email: string;
};

async function loadSupportContact(adminAccessToken: string): Promise<SupportContact> {
  const response = await fetch('/api/v1/admin/support-contact', {
    headers: { Authorization: `Bearer ${adminAccessToken}` },
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.error?.message ?? 'Could not load support contacts');
  }
  return result.data as SupportContact;
}

async function saveSupportContact(
  adminAccessToken: string,
  values: SupportContact,
): Promise<SupportContact> {
  const response = await fetch('/api/v1/admin/support-contact', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${adminAccessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(values),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.error?.message ?? 'Could not save support contacts');
  }
  return result.data as SupportContact;
}
```

Use the portal's existing admin authentication flow to obtain and refresh the token. Do not store
admin tokens in local storage if the portal already uses a more secure session mechanism.

## Validation and errors

- `phone` and `whatsapp` are required E.164 numbers, such as `+919847012345`.
- `email` is required and must be a valid email address.
- Unknown fields and partial request bodies are rejected.
- `400`: invalid input. Keep the form open and let the admin correct the values.
- `401`: the admin token is missing, invalid, or expired; use the existing sign-in flow.
- `403`: the signed-in user does not have the `ADMIN` or `SUPER_ADMIN` role.
- `404`: the JSON settings file is missing. The deployment must provision the file or restore its
  persistent volume.
- `500`: the file cannot be read or written. Show a generic failure and allow retry; do not display
  server file paths or internal errors.

## Backend file and deployment

The default JSON file is `backend/config/support-contact.json`. The backend process needs permission
to read and write it. The committed values are examples and must be replaced with the real support
contacts before release.

Set `SUPPORT_CONTACT_FILE` to override the path. Relative paths resolve from the backend directory.
In container or ephemeral deployments, point it to a persistent mounted file so admin updates survive
restarts and releases. Multiple backend replicas must share storage and coordinate writes; a local
JSON file alone does not synchronize replicas. Use one backend instance for this setup unless the
deployment provides those guarantees.

Updates are written using a temporary file followed by an atomic rename, so readers do not see a
partially-written JSON document. The file-based approach does not provide a change history. If
support-contact edits need audit history or the service runs multiple replicas without shared
coordination, move this setting to a shared database-backed configuration store.
