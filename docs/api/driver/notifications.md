# Driver Mobile — Notifications API

Provides inbox, read/unread filtering, and read-state management for authenticated drivers.

- **Base Path:** `/api/v1/driver/notifications`
- **Auth:** Driver Access Token JWT

*(Note: Driver FCM device token registration is handled via `POST /api/v1/driver-auth/device-token`.)*

---

## Endpoints

- `GET /api/v1/driver/notifications` — Paginated list of all notifications
- `GET /api/v1/driver/notifications/unread` — Unread notifications + `unreadCount`
- `GET /api/v1/driver/notifications/read` — Read notifications
- `PATCH /api/v1/driver/notifications/mark-all-read` — Mark all as read
- `PATCH /api/v1/driver/notifications/{id}/read` — Mark single notification as read
