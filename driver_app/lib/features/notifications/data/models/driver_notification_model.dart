import 'package:driver_app/features/notifications/domain/entities/driver_notification.dart';

/// Parses the backend notification DTO (`data` is a free-form map).
class DriverNotificationModel {
  static DriverNotification fromJson(Map<String, dynamic> json) {
    final rawData = json['data'];
    final data = <String, String>{};
    if (rawData is Map) {
      for (final entry in rawData.entries) {
        final value = entry.value;
        if (value != null) data[entry.key.toString()] = value.toString();
      }
    }

    final type = (json['type']?.toString() ?? data['type'] ?? 'GENERAL');

    return DriverNotification(
      id: json['id']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      body: json['body']?.toString() ?? '',
      type: type,
      data: data,
      // Backend sends isMarkAsRead (+ isRead alias).
      isRead: json['isMarkAsRead'] == true || json['isRead'] == true,
      readAt: _parseDate(json['readAt']),
      createdAt: _parseDate(json['createdAt']) ?? DateTime.now().toUtc(),
    );
  }

  static DateTime? _parseDate(Object? value) {
    if (value is String && value.isNotEmpty) return DateTime.tryParse(value);
    return null;
  }
}

/// Parses `data` of `GET /driver/notifications`.
class DriverNotificationListModel {
  static DriverNotificationPage fromJson(Map<String, dynamic> json) {
    final data = json['data'];
    final payload = data is Map<String, dynamic>
        ? data
        : data is Map
            ? Map<String, dynamic>.from(data)
            : json;

    final rawList = payload['notifications'];
    final notifications = <DriverNotification>[
      if (rawList is List)
        for (final item in rawList)
          if (item is Map)
            DriverNotificationModel.fromJson(
              Map<String, dynamic>.from(item),
            ),
    ];

    return DriverNotificationPage(
      notifications: notifications,
      totalCount: _asInt(payload['totalCount']) ?? notifications.length,
      unreadCount: _asInt(payload['unreadCount']) ??
          notifications.where((n) => n.isUnread).length,
      hasMore: payload['hasMore'] == true,
    );
  }

  static int? _asInt(Object? value) {
    if (value is int) return value;
    if (value is num) return value.toInt();
    if (value is String) return int.tryParse(value);
    return null;
  }
}
