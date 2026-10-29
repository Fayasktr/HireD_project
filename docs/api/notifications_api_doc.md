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

## 2. Authentication & Headers

All endpoints require authentication:

```http
Authorization: Bearer <ACCESS_TOKEN>
Content-Type: application/json
Accept: application/json
```

- **Driver App:** Use the Driver Access Token received from `POST /api/v1/driver-auth/login` or token refresh.
- **Company Portal:** Use the Company Access Token from `POST /api/v1/company/auth/login`.
- **Admin Panel:** Use the Admin Session Token / Cookie.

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

## 4. Company Portal Endpoints

Base route: `/api/v1/company/notifications`

| Endpoint | Method | Description |
|---|---|---|
| `/` | `GET` | List all notifications for authenticated company (`?page=&limit=&isMarkAsRead=`) |
| `/unread` | `GET` | List only unread notifications |
| `/read` | `GET` | List only read notifications |
| `/:id/read` | `PATCH` | Mark single notification as read |
| `/mark-all-read` | `PATCH` | Mark all unread notifications as read for the company |

---

## 5. Admin Panel Endpoints

Base route: `/api/v1/admin/notifications`

| Endpoint | Method | Description |
|---|---|---|
| `/` | `GET` | List admin notifications (supports `?all=true`, `?driverId=<UUID>`, `?companyId=<UUID>`) |
| `/unread` | `GET` | List unread admin notifications |
| `/read` | `GET` | List read admin notifications |
| `/:id/read` | `PATCH` | Mark notification as read |
| `/mark-all-read` | `PATCH` | Mark all unread admin notifications as read |

---

## 6. Notification Types Reference

| Type Code | Target Actor | Description |
|---|---|---|
| `TRIP_ASSIGNED` | Driver | A new trip was assigned to the driver by the dispatch desk |
| `TRIP_REASSIGNED` | Driver | An assigned trip was reassigned to another driver |
| `DOCUMENT_APPROVED` | Driver | Onboarding or renewal document was approved |
| `DOCUMENT_REJECTED` | Driver | Document verification failed, resubmission requested |
| `BANK_VERIFIED` | Driver | Bank account details approved by finance desk |
| `PAYOUT_CREDITED` | Driver | Payout or wallet settlement credit completed |
| `ORDER_ACCEPTED` | Company | Company order was accepted by admin |
| `TRIP_STARTED` | Company | Driver reached pickup and started trip |
| `TRIP_COMPLETED` | Company | Trip delivery confirmed with drop OTP |
| `SYSTEM_ALERT` | Admin | Emergency, SOS, or critical operational alert |

---

## 7. Flutter Dart Model & Service Reference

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
