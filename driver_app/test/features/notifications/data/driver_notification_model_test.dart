import 'package:driver_app/features/notifications/data/models/driver_notification_model.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('DriverNotificationModel.fromJson', () {
    test('parses the backend DTO (isMarkAsRead + nested data map)', () {
      final notification = DriverNotificationModel.fromJson({
        'id': 'n1',
        'title': 'New trip assigned',
        'body': 'Trip HD-1024 starts today',
        'type': 'TRIP_ASSIGNED',
        'data': {'type': 'TRIP_ASSIGNED', 'tripId': 't1', 'tripCode': 'HD-1'},
        'isMarkAsRead': false,
        'isRead': false,
        'readAt': null,
        'createdAt': '2026-12-02T09:00:00.000Z',
      });

      expect(notification.id, 'n1');
      expect(notification.title, 'New trip assigned');
      expect(notification.type, 'TRIP_ASSIGNED');
      expect(notification.data['tripId'], 't1');
      expect(notification.tripId, 't1');
      expect(notification.isRead, isFalse);
      expect(notification.isUnread, isTrue);
      expect(notification.readAt, isNull);
      expect(notification.createdAt.toIso8601String(), '2026-12-02T09:00:00.000Z');
    });

    test('treats the isRead alias as read and stringifies data values', () {
      final notification = DriverNotificationModel.fromJson({
        'id': 'n2',
        'title': 'Payout credited',
        'body': '',
        'type': 'PAYOUT_CREDITED',
        'data': {'payoutBatchId': 42},
        'isRead': true,
        'readAt': '2026-12-01T10:00:00.000Z',
        'createdAt': '2026-12-01T09:00:00.000Z',
      });

      expect(notification.isRead, isTrue);
      expect(notification.data['payoutBatchId'], '42');
      expect(notification.readAt, isNotNull);
    });

    test('falls back to data.type and GENERAL when type is missing', () {
      final fromData = DriverNotificationModel.fromJson({
        'id': 'n3',
        'title': 't',
        'body': 'b',
        'data': {'type': 'LEAVE_APPROVED'},
        'createdAt': '2026-12-01T09:00:00.000Z',
      });
      final bare = DriverNotificationModel.fromJson({
        'id': 'n4',
        'title': 't',
        'body': 'b',
        'createdAt': '2026-12-01T09:00:00.000Z',
      });

      expect(fromData.type, 'LEAVE_APPROVED');
      expect(bare.type, 'GENERAL');
      expect(bare.tripId, isNull);
    });
  });

  group('DriverNotificationListModel.fromJson', () {
    test('parses the paginated list envelope', () {
      final page = DriverNotificationListModel.fromJson({
        'status': 'success',
        'data': {
          'notifications': [
            {
              'id': 'n1',
              'title': 'a',
              'body': 'b',
              'type': 'GENERAL',
              'data': <String, dynamic>{},
              'isMarkAsRead': false,
              'createdAt': '2026-12-02T09:00:00.000Z',
            },
            {
              'id': 'n2',
              'title': 'c',
              'body': 'd',
              'type': 'GENERAL',
              'data': <String, dynamic>{},
              'isMarkAsRead': true,
              'createdAt': '2026-12-01T09:00:00.000Z',
            },
          ],
          'totalCount': 5,
          'unreadCount': 1,
          'hasMore': true,
        },
      });

      expect(page.notifications, hasLength(2));
      expect(page.totalCount, 5);
      expect(page.unreadCount, 1);
      expect(page.hasMore, isTrue);
    });

    test('derives counts when the envelope omits them', () {
      final page = DriverNotificationListModel.fromJson({
        'data': {
          'notifications': [
            {
              'id': 'n1',
              'title': 'a',
              'body': 'b',
              'data': <String, dynamic>{},
              'isMarkAsRead': false,
              'createdAt': '2026-12-02T09:00:00.000Z',
            },
          ],
        },
      });

      expect(page.totalCount, 1);
      expect(page.unreadCount, 1);
      expect(page.hasMore, isFalse);
    });
  });
}
