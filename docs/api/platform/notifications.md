# Platform Staff — Notifications API

Provides inbox, read/unread filtering, and read-state management for authenticated platform staff.

- **Base Path:** `/api/v1/staff/notifications`
- **Auth:** Staff JWT (`ALL` staff roles)

---

## Endpoints

### `GET /api/v1/staff/notifications`
Lists all notifications for the authenticated staff member (supports `page`, `limit`).

### `GET /api/v1/staff/notifications/unread`
Lists unread notifications and returns `unreadCount`.

### `GET /api/v1/staff/notifications/read`
Lists already-read notifications.

### `PATCH /api/v1/staff/notifications/mark-all-read`
Marks all unread notifications for the staff member as read.

### `PATCH /api/v1/staff/notifications/{id}/read`
Marks a single notification (`id` = UUID) as read.

### `POST /api/v1/staff/notifications/device-token`

Registers a push notification token for the authenticated staff member. Send `fcmToken` (10 to 512 characters) and optionally `platform` (1 to 32 characters).

### `DELETE /api/v1/staff/notifications/device-token`

Deactivates a token for the authenticated staff member. Use an HTTP client that accepts a JSON body for `DELETE` and send `{"fcmToken":"<device token>"}`. Both device endpoints return HTTP 200 with `status: "success"` and a `message`.
