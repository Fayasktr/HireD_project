# B2B Portal Real-Time Notifications (FCM Web Push)

## Overview

The B2B Portal (`b2b-portal`) uses **Firebase Cloud Messaging (FCM) Web Push** alongside the existing PostgreSQL-backed notifications inbox (`/api/v1/company/notifications`) to deliver real-time alerts and keep unread state synchronized across browser tabs and devices.

---

## Architecture

1. **Database (`company_devices` table):**
   - Defined in `backend/prisma/schema.prisma` (`CompanyDevice` model) with migration `20261130015200_add_company_devices`.
   - Stores `companyId`, unique `fcmToken`, `platform` (`WEB`), `isActive`, and `lastSeen`.
   - Separate from `driver_devices` so B2B company web sessions and driver mobile devices remain strictly isolated.

2. **Backend (`backend/src/modules/notifications/`):**
   - `PrismaCompanyDeviceRepository` (`repositories/company-device.repository.ts`) manages device token upserts, active token lookups, and stale token deactivation.
   - `NotificationService.sendToCompany()` persists the notification to `notifications` and dispatches an FCM `webpush` multicast via `buildWebMulticastFcmMessage()` to all active devices of that `companyId`.
   - `NotificationService.markCompanyNotificationRead()` and `markAllCompanyNotificationsRead()` dispatch **silent data-only FCM multicast messages** (`NOTIFICATION_READ` / `NOTIFICATIONS_ALL_READ`) so other open tabs/devices remove read items from their unread list in real time.
   - Stale or unregistered browser tokens (`messaging/invalid-registration-token`, `messaging/registration-token-not-registered`) are automatically marked `isActive = false`.

3. **B2B Portal Frontend (`b2b-portal/`):**
   - **Firebase Initialization (`src/config/firebase.ts`):** Reads `VITE_FIREBASE_*` and `VITE_FIREBASE_VAPID_KEY` from `.env`, checks browser support (`isSupported()`), and registers `/firebase-messaging-sw.js` with config passed via URL query parameters (so no credentials are hardcoded in `public/`).
   - **Background Service Worker (`public/firebase-messaging-sw.js`):** Handles background push alerts when the tab is unfocused or closed, and ignores silent `NOTIFICATION_READ` / `NOTIFICATIONS_ALL_READ` data sync messages so they never trigger unwanted OS popups.
   - **Foreground Listener & Token Lifecycle (`src/hooks/useFcmNotifications.ts`):**
     - Wired in `AppInitializer` (`src/App.tsx`).
     - Requests `Notification.requestPermission()` when authenticated, obtains the Web Push token via `getToken()`, and registers it via `POST /api/v1/company/notifications/device-token`.
     - On foreground `onMessage()`, displays a Toast alert for new notifications and invalidates `QUERY_KEYS.notifications.root` immediately.
     - On `NOTIFICATION_READ` / `NOTIFICATIONS_ALL_READ` sync messages, immediately removes the read notification(s) from the `['companyNotifications', 'unread']` React Query cache.
   - **Optimistic Unread Removal (`src/hooks/useNotifications.ts`):** `applyNotificationReadToCache` and `applyAllNotificationsReadToCache` immediately remove marked items from the `unread` tab cache without waiting for refetch.
   - **Logout Cleanup (`src/store/useAuthStore.ts`):** Deactivates the stored `b2b_fcm_token` via `DELETE /api/v1/company/notifications/device-token` before clearing the session.

---

## Environment Configuration

### B2B Portal (`b2b-portal/.env`)
```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_MEASUREMENT_ID=...
VITE_FIREBASE_VAPID_KEY=...
```

### Backend (`backend/.env`)
Ensure `FIREBASE_SERVICE_ACCOUNT_JSON` or `GOOGLE_APPLICATION_CREDENTIALS` is configured for the same Firebase project (`hire-d-53545`).
