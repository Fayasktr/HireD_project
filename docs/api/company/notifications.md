# B2B Corporate Portal — Notifications & FCM Device Tokens API

Manages corporate portal notifications and Firebase Cloud Messaging (FCM) web/app device token registration.

- **Base Path:** `/api/v1/company/notifications`
- **Auth:** Company JWT (`companyId` scoped)

---

## Notification Inbox

- `GET /api/v1/company/notifications` — Paginated list of all notifications
- `GET /api/v1/company/notifications/unread` — Unread notifications + `unreadCount`
- `GET /api/v1/company/notifications/read` — Read notifications
- `PATCH /api/v1/company/notifications/mark-all-read` — Mark all as read
- `PATCH /api/v1/company/notifications/{id}/read` — Mark single notification as read

---

## FCM Device Tokens

### `POST /api/v1/company/notifications/device-token`
Registers or refreshes an FCM push token for the authenticated corporate user.
```json
{
  "token": "fcm-registration-token",
  "platform": "WEB"
}
```

### `DELETE /api/v1/company/notifications/device-token`
Deactivates a registered FCM push token on logout or permission revocation.
```json
{
  "token": "fcm-registration-token"
}
```
