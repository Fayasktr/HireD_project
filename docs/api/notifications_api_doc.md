# Unified Notifications API Documentation

> **Target Platform:** Mobile (Flutter Driver App), B2B Portal (Company Web), Admin Panel (React)  
> **Base URL:** `/api/v1`  
> **Status:** Production Ready  

---

## 1. Overview & Architecture

HireD uses a unified, multi-tenant notifications system. Every notification delivered to a user (whether via push alert or background trigger) is persisted to the database `notifications` table.

Clients (such as the Flutter Driver App) can query their persistent inbox, filter by read/unread status, and mark notifications as read individually or in bulk.

### Key Data Model (`Notification`)

| Field | Type | Description |
|---|---|---|
| `id` | `String` (UUID) | Unique identifier of the notification |
| `driverId` | `String?` (UUID) | Target driver ID (present for driver notifications) |
| `companyId` | `String?` (UUID) | Target company ID (present for company notifications) |
| `userId` | `String?` (UUID) | Target user ID (present for admin notifications) |
| `title` | `String` | Display title (e.g. `New Trip Assigned! 🚗`) |
| `body` | `String` | Detailed message text |
| `type` | `String` | Category code (e.g. `TRIP_ASSIGNED`, `DOCUMENT_APPROVED`) |
| `data` | `Map<String, dynamic>` | Structured payload metadata (e.g. `tripId`, `tripCode`, etc.) |
| `isMarkAsRead` | `bool` | `true` if read, `false` if unread |
| `isRead` | `bool` | Convenience alias identical to `isMarkAsRead` |
| `readAt` | `String?` (ISO 8601) | Timestamp when marked as read, or `null` |
| `createdAt` | `String` (ISO 8601) | Timestamp when notification was issued |
| `updatedAt` | `String` (ISO 8601) | Timestamp when record was last updated |

---

## 2. Authentication, RBAC & Tenant Isolation

All endpoints require a valid JWT Bearer token:

```http
Authorization: Bearer <ACCESS_TOKEN>
Content-Type: application/json
Accept: application/json
```

### Role-Based Access Control (RBAC) Matrix

| Route Prefix | Guard Middleware | Allowed Roles | Tenant / Actor Scoping |
|---|---|---|---|
| `/api/v1/driver/notifications/*` | `createDriverAccessTokenMiddleware()` | `DRIVER` | Scoped strictly to `res.locals.driverId` from the driver JWT (`where: { id, driverId }`) |
| `/api/v1/company/notifications/*` | `createCompanyAuthMiddleware()` | `COMPANY` (B2B Partner) | Scoped strictly to `res.locals.companyId` from the company JWT (`where: { id, companyId }`) |
| `/api/v1/staff/notifications/*` | `authenticateAdmin()` (`authenticateStaff()`) | All 6 internal staff roles (`SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `HR`, `ACCOUNTS`, `LEAD_HEAD`) | Defaults to personal inbox (`res.locals.user.sub`); supports global inspection via `?all=true`, `?driverId=<UUID>`, or `?companyId=<UUID>` |

- **Unauthenticated requests** (missing or invalid JWT) return `401 Unauthorized`.
- **Unauthorized role requests** (e.g., a token without one of the 6 staff roles calling `/api/v1/staff/notifications/*`) return `403 Forbidden`.
- **Cross-tenant / cross-actor mutations** (e.g., Driver A or Company A calling `PATCH /:id/read` on another actor's notification) return `404 Not Found` to prevent IDOR enumeration.

---

## 3. Driver App Endpoints (Flutter Integration)

Base route: `/api/v1/driver/notifications`

### 3.1 Get All Driver Notifications
Retrieve paginated notifications with optional read/unread filtering.

- **HTTP Method:** `GET`
- **Route:** `/api/v1/driver/notifications`
- **Query Parameters:**
  - `page` *(optional, int, default: 1)*: Page number.
  - `limit` *(optional, int, default: 20, max: 100)*: Items per page.
  - `isMarkAsRead` *(optional, bool)*: Filter by read status (`true` or `false`).
  - `type` *(optional, string)*: Filter by notification type.

#### Response (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "notifications": [
      {
        "id": "7f3bc136-5946-4ce4-acd3-a6edb1b7c0e1",
        "driverId": "e1111111-1111-1111-1111-111111111111",
        "companyId": null,
        "userId": null,
        "title": "New Trip Assigned! 🚗",
        "body": "You have been assigned trip TRP-20261030-2857.",
        "type": "TRIP_ASSIGNED",
        "data": {
          "type": "TRIP_ASSIGNED",
          "tripId": "trip-7f3bc136-5946-4ce4-acd3-a6edb1b7c0e1",
          "tripCode": "TRP-20261030-2857",
          "pickupAddress": "Willingdon Island Wharf 2, Kochi",
          "dropAddress": "Kalamassery Industrial Estate, Kochi",
          "scheduledAt": "2026-10-30T10:00:00.000Z"
        },
        "isMarkAsRead": false,
        "isRead": false,
        "readAt": null,
        "createdAt": "2026-10-29T17:46:44.120Z",
        "updatedAt": "2026-10-29T17:46:44.120Z"
      }
    ],
    "totalCount": 14,
    "unreadCount": 3,
    "page": 1,
    "limit": 20,
    "hasMore": false
  }
}
```

---

### 3.2 Get Unread Driver Notifications
Dedicated shortcut endpoint for the unread tab or badge counter.

- **HTTP Method:** `GET`
- **Route:** `/api/v1/driver/notifications/unread`
- **Query Parameters:**
  - `page` *(optional, int, default: 1)*
  - `limit` *(optional, int, default: 20)*

#### Response (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "notifications": [
      {
        "id": "7f3bc136-5946-4ce4-acd3-a6edb1b7c0e1",
        "driverId": "e1111111-1111-1111-1111-111111111111",
        "title": "New Trip Assigned! 🚗",
        "body": "You have been assigned trip TRP-20261030-2857.",
        "type": "TRIP_ASSIGNED",
        "data": { "tripId": "trip-7f3bc136" },
        "isMarkAsRead": false,
        "isRead": false,
        "readAt": null,
        "createdAt": "2026-10-29T17:46:44.120Z",
        "updatedAt": "2026-10-29T17:46:44.120Z"
      }
    ],
    "totalCount": 3,
    "unreadCount": 3,
    "page": 1,
    "limit": 20,
    "hasMore": false
  }
}
```

---

### 3.3 Get Read Driver Notifications
Dedicated shortcut endpoint for read history.

- **HTTP Method:** `GET`
- **Route:** `/api/v1/driver/notifications/read`
- **Query Parameters:** `page`, `limit`

#### Response (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "notifications": [...],
    "totalCount": 11,
    "unreadCount": 3,
    "page": 1,
    "limit": 20,
    "hasMore": false
  }
}
```

---

### 3.4 Mark Single Notification as Read
Called when a driver taps on a notification card.

- **HTTP Method:** `PATCH`
- **Route:** `/api/v1/driver/notifications/:id/read`
- **Path Parameters:**
  - `id` *(required, UUID)*: The notification ID.

#### Response (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "id": "7f3bc136-5946-4ce4-acd3-a6edb1b7c0e1",
    "isMarkAsRead": true,
    "readAt": "2026-10-29T18:05:12.345Z"
  }
}
```

#### Error Response (`404 Not Found`)
```json
{
  "status": "error",
  "message": "Notification not found or access denied",
  "code": "NOT_FOUND",
  "details": null
}
```

---

### 3.5 Mark All Notifications as Read
Called when a driver taps "Mark all as read".

- **HTTP Method:** `PATCH`
- **Route:** `/api/v1/driver/notifications/mark-all-read`

#### Response (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "affectedCount": 3,
    "markedAt": "2026-10-29T18:05:45.678Z"
  }
}
```

---

## 4. Company Portal Endpoints (B2B Web Push & Inbox)

Base route: `/api/v1/company/notifications`

| Endpoint | Method | Description |
|---|---|---|
| `/` | `GET` | List all notifications for authenticated company (`?page=&limit=&isMarkAsRead=`) |
| `/unread` | `GET` | List only unread notifications |
| `/read` | `GET` | List only read notifications |
| `/:id/read` | `PATCH` | Mark single notification as read (also dispatches silent `NOTIFICATION_READ` FCM sync) |
| `/mark-all-read` | `PATCH` | Mark all unread notifications as read for the company (also dispatches silent `NOTIFICATIONS_ALL_READ` FCM sync) |
| `/device-token` | `POST` | Register or refresh a Web Push FCM token for the authenticated company |
| `/device-token` | `DELETE` | Deactivate a Web Push FCM token (called on logout) |

### 4.1 Register Company FCM Device Token
Registers a browser/client Web Push FCM token in `company_devices` for real-time push alerts and cross-tab read sync.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/company/notifications/device-token`
- **Request Body:**
```json
{
  "fcmToken": "<WEB_PUSH_FCM_TOKEN>",
  "platform": "WEB"
}
```
  - `fcmToken` *(required, string, 10..512 chars)*: Browser FCM registration token.
  - `platform` *(optional, string, max 32 chars, default: `"WEB"`)*: Client platform identifier.

#### Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Device token registered"
}
```

### 4.2 Deactivate Company FCM Device Token
Marks the given FCM token as inactive (`isActive: false`) for the authenticated company, typically called during logout.

- **HTTP Method:** `DELETE`
- **Route:** `/api/v1/company/notifications/device-token`
- **Request Body:**
```json
{
  "fcmToken": "<WEB_PUSH_FCM_TOKEN>"
}
```

#### Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Device token deactivated"
}
```

### 4.3 Real-Time FCM Web Push & Silent Sync Payloads
When `NotificationService.sendToCompany()` runs, it persists the notification and dispatches a `webpush` FCM multicast message to all active `company_devices`:
- **New Notification Payload (`data`):**
  - `action`: `"NEW_NOTIFICATION"`
  - `notificationId`: `<UUID>`
  - `type`: Notification type code (e.g. `ORDER_ACCEPTED`, `TRIP_STARTED`)
- **Silent Read-Sync Payloads (Data-Only, No OS Popup):**
  - Single mark-as-read (`PATCH /:id/read`): `{ "action": "NOTIFICATION_READ", "notificationId": "<UUID>" }`
  - Mark all as read (`PATCH /mark-all-read`): `{ "action": "NOTIFICATIONS_ALL_READ" }`

---

## 5. Staff / Admin Panel Endpoints

Base route: `/api/v1/staff/notifications`

| Endpoint | Method | Description |
|---|---|---|
| `/` | `GET` | List staff/admin notifications (supports `?all=true`, `?driverId=<UUID>`, `?companyId=<UUID>`) |
| `/unread` | `GET` | List unread staff/admin notifications |
| `/read` | `GET` | List read staff/admin notifications |
| `/:id/read` | `PATCH` | Mark notification as read |
| `/mark-all-read` | `PATCH` | Mark all unread staff/admin notifications as read |

---

## 6. Notification Types Reference

| Type Code | Target Actor | Description |
|---|---|---|
| `TRIP_ASSIGNED` | Driver | A new trip was assigned to the driver by the dispatch desk |
| `TRIP_REASSIGNED` | Driver | An assigned trip was reassigned to this driver |
| `TRIP_UNASSIGNED` | Driver | A previously assigned trip was reassigned to another driver |
| `ACCOUNT_ACTIVATED` | Driver | Driver account status transitioned to `ACTIVE` |
| `ACCOUNT_SUSPENDED` | Driver | Driver account suspended by staff with reason |
| `DOCUMENT_APPROVED` | Driver | Onboarding or renewal document was approved |
| `DOCUMENT_REJECTED` | Driver | Single KYC document verification failed, resubmission requested |
| `DOCUMENTS_REJECTED` | Driver | Batch onboarding review rejected one or more KYC document slots |
| `BANK_VERIFIED` | Driver | Bank account details approved by finance desk |
| `BANK_REJECTED` | Driver | Bank account verification rejected with field reasons |
| `BANK_DOCUMENT_REJECTED` | Driver | Bank passbook document rejected by reviewer |
| `PAYOUT_CREDITED` | Driver | Payout or wallet settlement credit completed |
| `ORDER_ACCEPTED` | Company | Company order was accepted by operations desk |
| `TRIP_STARTED` | Company | Driver reached pickup and started trip |
| `TRIP_COMPLETED` | Company | Trip delivery confirmed with drop OTP |
| `SYSTEM_ALERT` | Admin / Staff | Emergency, SOS, or critical operational alert |

---

## 7. Service Wiring, Dependency Injection & Test Isolation

The notifications module (`backend/src/modules/notifications/`) exposes both a production singleton and a zero-IO fallback for deterministic testing:

- **`notificationService` (`NotificationService`)**: Default production service wired with `PrismaDriverDeviceRepository`, `PrismaCompanyDeviceRepository`, `PrismaNotificationRepository`, and Firebase Cloud Messaging (`defaultMessaging`).
- **`noopNotificationService` (`INotificationService`)**: Pure in-memory no-op implementation backed by `noopDriverDeviceRepository`, `noopCompanyDeviceRepository`, and `noopNotificationRepository` that never issues PostgreSQL queries or Firebase network calls.

### Cross-Module Consumer Wiring (`AdminDriversService` & `AdminOrdersService`)

Both `AdminDriversService` (`createAdminDriversModule`) and `AdminOrdersService` (`createAdminOrdersModule`) accept an optional `notificationService?: INotificationService`:

1. **Explicit Injection**: When a caller or test passes a custom `INotificationService` (such as a spy/mock in `admin-drivers.notifications.test.ts` or `admin-trips.create.test.ts`), the injected instance is used directly.
2. **Production Prisma Repository**: When `notificationService` is omitted and the primary domain repository is an instance of `PrismaAdminDriversRepository` or `PrismaAdminOrdersRepository`, the service defaults to `notificationService` (persisting notifications in PostgreSQL and dispatching FCM push messages).
3. **In-Memory / Non-Prisma Repository Isolation**: When `notificationService` is omitted and the primary repository is an in-memory test double (`InMemoryAdminDriversRepository` or `InMemoryAdminOrdersRepository`), the service defaults to `noopNotificationService`. Similarly, constructing `new NotificationService(mockDeviceRepo, mockMessaging)` with a non-Prisma `IDriverDeviceRepository` defaults to `noopNotificationRepository`. This prevents background notification hooks (`void this.notificationService.sendToDriver(...)`) from inserting synthetic in-memory driver UUIDs into PostgreSQL and violating `notifications_driver_id_fkey`.

---

## 8. Flutter Dart Model & Service Reference

### Dart Data Model

```dart
class NotificationModel {
  final String id;
  final String? driverId;
  final String title;
  final String body;
  final String type;
  final Map<String, dynamic> data;
  final bool isMarkAsRead;
  final DateTime? readAt;
  final DateTime createdAt;

  NotificationModel({
    required this.id,
    this.driverId,
    required this.title,
    required this.body,
    required this.type,
    required this.data,
    required this.isMarkAsRead,
    this.readAt,
    required this.createdAt,
  });

  factory NotificationModel.fromJson(Map<String, dynamic> json) {
    return NotificationModel(
      id: json['id'] as String,
      driverId: json['driverId'] as String?,
      title: json['title'] as String? ?? '',
      body: json['body'] as String? ?? '',
      type: json['type'] as String? ?? 'GENERAL',
      data: json['data'] != null ? Map<String, dynamic>.from(json['data'] as Map) : {},
      isMarkAsRead: json['isMarkAsRead'] as bool? ?? json['isRead'] as bool? ?? false,
      readAt: json['readAt'] != null ? DateTime.tryParse(json['readAt'] as String) : null,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }
}
```
