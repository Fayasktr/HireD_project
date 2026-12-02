/// One in-app notification row for the signed-in driver.
class DriverNotification {
  const DriverNotification({
    required this.id,
    required this.title,
    required this.body,
    required this.type,
    required this.data,
    required this.isRead,
    required this.createdAt,
    this.readAt,
  });

  final String id;
  final String title;
  final String body;

  /// Backend event type, e.g. `TRIP_ASSIGNED` (also in [data]).
  final String type;

  /// Backend `data` payload (string values), used for tap navigation.
  final Map<String, String> data;
  final bool isRead;
  final DateTime? readAt;
  final DateTime createdAt;

  bool get isUnread => !isRead;

  String? get tripId {
    final value = data['tripId']?.trim();
    return value == null || value.isEmpty ? null : value;
  }

  DriverNotification copyWith({bool? isRead, DateTime? readAt}) {
    return DriverNotification(
      id: id,
      title: title,
      body: body,
      type: type,
      data: data,
      isRead: isRead ?? this.isRead,
      createdAt: createdAt,
      readAt: readAt ?? this.readAt,
    );
  }
}

/// Paginated notification list plus the driver's total unread count.
class DriverNotificationPage {
  const DriverNotificationPage({
    required this.notifications,
    required this.totalCount,
    required this.unreadCount,
    required this.hasMore,
  });

  final List<DriverNotification> notifications;
  final int totalCount;
  final int unreadCount;
  final bool hasMore;
}
